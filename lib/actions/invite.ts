"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/types";

// Tenants never self-register: a landlord invites them to a specific unit
// here. This creates the auth user (which fires the profiles trigger with
// role="tenant") and the lease row in one step, then Supabase emails the
// tenant an invite link to set their password.
export async function inviteTenant(
  propertyId: string,
  unitId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const email = String(formData.get("email") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "");
  const monthlyRent = Number(formData.get("monthlyRent") ?? "");

  if (!email || !fullName || !startDate || !monthlyRent) {
    return { error: "Email, name, start date, and monthly rent are all required." };
  }

  // Defense in depth: RLS would also block inserting a lease onto a unit
  // that isn't this landlord's, but check early for a clean error message.
  const { data: property } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("landlord_id", landlord.id)
    .single();

  if (!property) return { error: "Property not found." };

  const { data: unit } = await supabase
    .from("units")
    .select("id")
    .eq("id", unitId)
    .eq("property_id", propertyId)
    .single();

  if (!unit) return { error: "Unit not found." };

  const { data: activeLease } = await supabase
    .from("leases")
    .select("id")
    .eq("unit_id", unitId)
    .eq("status", "active")
    .maybeSingle();

  if (activeLease) return { error: "This unit already has an active tenant. End that tenancy first." };

  const admin = createAdminClient();
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { role: "tenant", full_name: fullName },
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
  });

  if (inviteError || !invited.user) {
    return { error: inviteError?.message ?? "Could not invite tenant." };
  }

  const { error: leaseError } = await supabase.from("leases").insert({
    unit_id: unitId,
    tenant_id: invited.user.id,
    start_date: startDate,
    monthly_rent_cents: Math.round(monthlyRent * 100),
  });

  if (leaseError) return { error: leaseError.message };

  revalidatePath(`/landlord/properties/${propertyId}`);
  return { error: null };
}
