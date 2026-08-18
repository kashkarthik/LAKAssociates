"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/roles";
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

  if (!name || !addressLine1 || !city || !state || !zip) {
    return { error: "Name, address, city, state, and zip are required." };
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
      notes: notes || null,
    })
    .select("id")
    .single();

  if (error || !property) return { error: error?.message ?? "Could not create property." };

  // Every property starts with one default unit so single-family homes
  // work with zero extra steps; multi-unit buildings can add more units
  // from the property detail page.
  const { error: unitError } = await supabase
    .from("units")
    .insert({ property_id: property.id, unit_label: "Main" });

  if (unitError) return { error: unitError.message };

  revalidatePath("/landlord/dashboard");
  redirect(`/landlord/properties/${property.id}`);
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
