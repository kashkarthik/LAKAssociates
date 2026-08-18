"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/roles";
import { MAINTENANCE_CATEGORIES } from "@/lib/constants";
import type { ActionState } from "@/lib/actions/types";
import type { MaintenanceCategory } from "@/lib/supabase/types";

// Vendors never self-register: a landlord invites them onto their roster
// here, same shape as inviteTenant. Vendor-specific fields (business name,
// service categories) aren't set by the profiles-creation trigger, so they're
// filled in with a follow-up update via the admin client right after invite.
export async function inviteVendor(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const email = String(formData.get("email") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const businessName = String(formData.get("businessName") ?? "").trim();
  const categories = formData.getAll("categories") as MaintenanceCategory[];

  if (!email) return { error: "Email is required." };
  if (!fullName) return { error: "Contact name is required." };
  if (categories.length === 0) return { error: "Select at least one service category." };
  if (!categories.every((c) => MAINTENANCE_CATEGORIES.includes(c))) {
    return { error: "Invalid category selected." };
  }

  const admin = createAdminClient();
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { role: "vendor", full_name: fullName },
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
  });

  if (inviteError || !invited.user) {
    return { error: inviteError?.message ?? "Could not invite vendor." };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ vendor_business_name: businessName || null, vendor_categories: categories })
    .eq("id", invited.user.id);

  if (profileError) return { error: profileError.message };

  const { error: rosterError } = await supabase
    .from("landlord_vendors")
    .insert({ landlord_id: landlord.id, vendor_id: invited.user.id });

  if (rosterError) return { error: rosterError.message };

  revalidatePath("/landlord/vendors");
  return { error: null };
}
