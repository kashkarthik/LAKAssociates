"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/roles";
import { isRealAddress } from "@/lib/address/validate";
import type { ActionState } from "@/lib/actions/types";

export async function createProperty(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const addressLine1 = String(formData.get("addressLine1") ?? "").trim();
  const addressLine2 = String(formData.get("addressLine2") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim();
  const zip = String(formData.get("zip") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const bedrooms = formData.get("bedrooms") ? Number(formData.get("bedrooms")) : null;
  const bathrooms = formData.get("bathrooms") ? Number(formData.get("bathrooms")) : null;

  if (!name || !addressLine1 || !city || !state || !zip) {
    return { error: "Name, address, city, state, and zip are required." };
  }

  if (!(await isRealAddress({ addressLine1, city, state, zip }))) {
    return {
      error: "We couldn't find that address. Double check the street, city, state, and zip.",
    };
  }

  const { data: property, error } = await supabase
    .from("properties")
    .insert({
      landlord_id: landlord.id,
      name,
      address_line1: addressLine1,
      address_line2: addressLine2 || null,
      city,
      state,
      zip,
    })
    .select("id")
    .single();

  if (error || !property) return { error: error?.message ?? "Could not create property." };

  // Every property starts with one default unit so single-family homes
  // work with zero extra steps; multi-unit buildings can add more units
  // (with their own bed/bath counts) from the property detail page.
  const { error: unitError } = await supabase
    .from("units")
    .insert({ property_id: property.id, unit_label: "Main", bedrooms, bathrooms });

  if (unitError) return { error: unitError.message };

  if (notes) {
    const { error: notesError } = await supabase
      .from("property_notes")
      .insert({ property_id: property.id, notes });
    if (notesError) return { error: notesError.message };
  }

  revalidatePath("/landlord/dashboard");
  redirect(`/landlord/properties/${property.id}`);
}

export async function updateProperty(
  propertyId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const addressLine1 = String(formData.get("addressLine1") ?? "").trim();
  const addressLine2 = String(formData.get("addressLine2") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim();
  const zip = String(formData.get("zip") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!name || !addressLine1 || !city || !state || !zip) {
    return { error: "Name, address, city, state, and zip are required." };
  }

  if (!(await isRealAddress({ addressLine1, city, state, zip }))) {
    return {
      error: "We couldn't find that address. Double check the street, city, state, and zip.",
    };
  }

  const { error } = await supabase
    .from("properties")
    .update({
      name,
      address_line1: addressLine1,
      address_line2: addressLine2 || null,
      city,
      state,
      zip,
    })
    .eq("id", propertyId)
    .eq("landlord_id", landlord.id);

  if (error) return { error: error.message };

  const { error: notesError } = await supabase
    .from("property_notes")
    .upsert({ property_id: propertyId, notes, updated_at: new Date().toISOString() });
  if (notesError) return { error: notesError.message };

  revalidatePath(`/landlord/properties/${propertyId}`);
  revalidatePath("/landlord/dashboard");
  return { error: null };
}

export async function deleteProperty(propertyId: string): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  // units -> properties and leases -> units both cascade on delete, so a
  // lease with no maintenance/payment history yet (e.g. a brand-new
  // tenancy) would otherwise vanish -- along with its documents -- with no
  // error at all. Block on ANY lease ever having existed here (active or
  // ended), not just ones with a Postgres FK actually in the way.
  const { data: units } = await supabase.from("units").select("id").eq("property_id", propertyId);
  const unitIds = (units ?? []).map((u) => u.id);

  if (unitIds.length) {
    const { data: anyLease } = await supabase
      .from("leases")
      .select("id")
      .in("unit_id", unitIds)
      .limit(1)
      .maybeSingle();

    if (anyLease) {
      return {
        error:
          "This property has tenant history on record and can't be deleted, to avoid losing lease records. Remove it from a state where no unit has ever had a tenant if you really need to delete it.",
      };
    }
  }

  const { error } = await supabase
    .from("properties")
    .delete()
    .eq("id", propertyId)
    .eq("landlord_id", landlord.id);

  if (error) {
    // Postgres foreign-key violation: maintenance or payment history exists
    // that isn't safe to cascade-delete silently (belt-and-suspenders with
    // the lease check above, which covers the same cases plus more).
    if (error.code === "23503") {
      return {
        error: "This property has maintenance requests or payment history on record and can't be deleted.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/landlord/dashboard");
  return { error: null };
}

export async function addUnit(
  propertyId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole("landlord");
  const supabase = await createClient();

  const unitLabel = String(formData.get("unitLabel") ?? "").trim();
  const bedrooms = formData.get("bedrooms") ? Number(formData.get("bedrooms")) : null;
  const bathrooms = formData.get("bathrooms") ? Number(formData.get("bathrooms")) : null;

  if (!unitLabel) return { error: "Unit label is required." };

  const { error } = await supabase
    .from("units")
    .insert({ property_id: propertyId, unit_label: unitLabel, bedrooms, bathrooms });

  if (error) return { error: error.message };

  revalidatePath(`/landlord/properties/${propertyId}`);
  return { error: null };
}
