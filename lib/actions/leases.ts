"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/types";

// Ends a tenancy without deleting the lease row -- rent payment history,
// documents, and maintenance requests all reference it and stay intact.
// Every gate that matters (new rent charges, new maintenance requests, the
// tenant dashboard) already checks `status = 'active'`, so this alone is
// enough to free the unit up for a new tenant. RLS (leases_all_landlord)
// already restricts this to leases on the caller's own properties.
export async function vacateLease(leaseId: string, propertyId: string): Promise<ActionState> {
  await requireRole("landlord");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("leases")
    .update({ status: "ended", end_date: new Date().toISOString().slice(0, 10) })
    .eq("id", leaseId)
    .eq("status", "active")
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!data) return { error: "Could not end this tenancy." };

  revalidatePath(`/landlord/properties/${propertyId}`);
  revalidatePath("/landlord/dashboard");
  return { error: null };
}
