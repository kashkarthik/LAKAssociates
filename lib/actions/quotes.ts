"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole, getCurrentProfile } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/types";

export async function submitQuote(
  requestId: string,
  path: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const vendor = await requireRole("vendor");
  const supabase = await createClient();

  const amount = Number(formData.get("amount") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();

  if (!amount || amount <= 0) return { error: "Enter a valid quote amount." };

  const { error } = await supabase.from("quotes").insert({
    maintenance_request_id: requestId,
    vendor_id: vendor.id,
    amount_cents: Math.round(amount * 100),
    notes: notes || null,
    proposed_by: "vendor",
  });

  if (error) return { error: error.message };

  await supabase
    .from("maintenance_requests")
    .update({ status: "quote_pending" })
    .eq("id", requestId)
    .eq("status", "submitted");

  revalidatePath(path);
  return { error: null };
}

export async function counterQuote(
  quoteId: string,
  path: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile || (profile.role !== "landlord" && profile.role !== "vendor")) {
    return { error: "Not signed in." };
  }

  const amount = Number(formData.get("amount") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  if (!amount || amount <= 0) return { error: "Enter a valid amount." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("quotes")
    .update({
      amount_cents: Math.round(amount * 100),
      notes: notes || null,
      proposed_by: profile.role,
      status: "countered",
    })
    .eq("id", quoteId);

  if (error) return { error: error.message };

  revalidatePath(path);
  return { error: null };
}

export async function respondToQuote(
  quoteId: string,
  requestId: string,
  path: string,
  decision: "accept" | "reject" | "withdraw",
): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();

  if (decision === "accept") {
    // Read the quote under the caller's own session first: RLS
    // (quotes_select) only lets this succeed if the caller is either the
    // quote's own vendor or the landlord of its request, so this doubles
    // as the authorization check for everything below.
    const { data: quote } = await supabase
      .from("quotes")
      .select("vendor_id, maintenance_request_id")
      .eq("id", quoteId)
      .eq("maintenance_request_id", requestId)
      .single();
    if (!quote) return { error: "Quote not found." };

    const { error: quoteError } = await supabase
      .from("quotes")
      .update({ status: "accepted" })
      .eq("id", quoteId);
    if (quoteError) return { error: quoteError.message };

    // Accepting can be triggered by either party, but updating the request
    // (landlord-only RLS) and adding the vendor to the chat thread
    // (participant-only RLS) are each only directly permitted to ONE side.
    // Since the quote update above already proved the caller's authority
    // to accept, the rest of this transition runs as admin rather than
    // silently no-op'ing (Postgres doesn't error on an UPDATE that RLS
    // filters down to zero matching rows -- it just does nothing) when the
    // vendor is the one clicking accept.
    const admin = createAdminClient();

    const { error: requestError } = await admin
      .from("maintenance_requests")
      .update({ assigned_vendor_id: quote.vendor_id, status: "confirmed" })
      .eq("id", requestId);
    if (requestError) return { error: requestError.message };

    const { data: thread } = await admin
      .from("chat_threads")
      .select("id")
      .eq("maintenance_request_id", requestId)
      .single();

    if (thread) {
      const { error: participantError } = await admin
        .from("chat_thread_participants")
        .insert({ thread_id: thread.id, profile_id: quote.vendor_id });
      // Vendor may already be a participant on a retry; ignore that case,
      // surface anything else.
      if (participantError && !participantError.message.includes("duplicate key")) {
        return { error: participantError.message };
      }
    }
  } else {
    const status = decision === "reject" ? "rejected" : "withdrawn";
    const { error } = await supabase.from("quotes").update({ status }).eq("id", quoteId);
    if (error) return { error: error.message };
  }

  revalidatePath(path);
  return { error: null };
}
