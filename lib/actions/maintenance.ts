"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/roles";
import { MAINTENANCE_CATEGORIES } from "@/lib/constants";
import type { ActionState } from "@/lib/actions/types";
import type { MaintenanceCategory, MaintenanceStatus } from "@/lib/supabase/types";

export async function createMaintenanceRequest(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const category = String(formData.get("category") ?? "") as MaintenanceCategory;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!MAINTENANCE_CATEGORIES.includes(category)) return { error: "Choose a category." };
  if (!title || !description) return { error: "Title and description are required." };

  const { data: lease } = await supabase
    .from("leases")
    .select("unit_id")
    .eq("tenant_id", tenant.id)
    .eq("status", "active")
    .maybeSingle();

  if (!lease) return { error: "No active lease found for your account." };

  const { data: unit } = await supabase
    .from("units")
    .select("property_id")
    .eq("id", lease.unit_id)
    .single();

  const { data: property } = unit
    ? await supabase.from("properties").select("landlord_id").eq("id", unit.property_id).single()
    : { data: null };

  if (!property) return { error: "Could not determine the landlord for your unit." };

  const { data: request, error } = await supabase
    .from("maintenance_requests")
    .insert({
      unit_id: lease.unit_id,
      tenant_id: tenant.id,
      landlord_id: property.landlord_id,
      category,
      title,
      description,
    })
    .select("id")
    .single();

  if (error || !request) return { error: error?.message ?? "Could not submit request." };

  // Create the tenant<->landlord chat thread now so it's ready the moment
  // either side opens the request; the vendor joins in Phase 2 on quote
  // acceptance (see supabase/migrations/0005_chat.sql).
  //
  // The thread's id is generated here rather than read back via
  // `.select().single()` after insert: Postgres applies the table's SELECT
  // policy to that read-back too, and "you can see this thread if you're a
  // participant" can't be true yet -- the participant rows don't exist
  // until the next insert below. Supplying our own id sidesteps needing
  // that read entirely.
  const threadId = crypto.randomUUID();
  const { error: threadError } = await supabase
    .from("chat_threads")
    .insert({ id: threadId, maintenance_request_id: request.id });

  if (threadError) return { error: threadError.message };

  const { error: participantsError } = await supabase.from("chat_thread_participants").insert([
    { thread_id: threadId, profile_id: tenant.id },
    { thread_id: threadId, profile_id: property.landlord_id },
  ]);

  if (participantsError) return { error: participantsError.message };

  revalidatePath("/tenant/dashboard");
  redirect(`/tenant/maintenance/${request.id}`);
}

export async function updateMaintenanceStatus(
  requestId: string,
  status: MaintenanceStatus,
): Promise<ActionState> {
  await requireRole("landlord");
  const supabase = await createClient();

  const { error } = await supabase
    .from("maintenance_requests")
    .update({ status })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath(`/landlord/maintenance/${requestId}`);
  revalidatePath("/landlord/dashboard");
  return { error: null };
}

// Tenant-only, and only while no vendor has been confirmed yet (RLS also
// enforces this -- see maintenance_update_tenant_retract).
export async function retractMaintenanceRequest(requestId: string): Promise<ActionState> {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { error } = await supabase
    .from("maintenance_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("tenant_id", tenant.id);

  if (error) return { error: error.message };

  revalidatePath("/tenant/maintenance");
  return { error: null };
}

// Landlord-only. Hard delete -- attachments, quotes, and the chat thread
// (with its messages/participants) all cascade from maintenance_requests.
export async function deleteMaintenanceRequest(requestId: string): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const { error } = await supabase
    .from("maintenance_requests")
    .delete()
    .eq("id", requestId)
    .eq("landlord_id", landlord.id);

  if (error) return { error: error.message };

  revalidatePath("/landlord/maintenance");
  return { error: null };
}
