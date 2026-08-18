"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/roles";
import { getStripe } from "@/lib/stripe/server";
import type { ActionState } from "@/lib/actions/types";

export async function createPaymentRequest(
  requestId: string,
  path: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile || (profile.role !== "landlord" && profile.role !== "vendor")) {
    return { error: "Not signed in." };
  }

  const amount = Number(formData.get("amount") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const payerRole = String(formData.get("payerRole") ?? "");

  if (!amount || amount <= 0) return { error: "Enter a valid amount." };
  if (payerRole !== "tenant" && payerRole !== "landlord") {
    return { error: "Choose who this request is for." };
  }
  if (profile.role === "landlord" && payerRole === "landlord") {
    return { error: "You can't request a payment from yourself." };
  }

  const supabase = await createClient();

  const { data: request } = await supabase
    .from("maintenance_requests")
    .select("tenant_id, landlord_id, assigned_vendor_id")
    .eq("id", requestId)
    .single();

  if (!request) return { error: "Request not found." };
  if (!request.assigned_vendor_id) {
    return { error: "This job needs a confirmed vendor before requesting payment." };
  }

  const { data: quote } = await supabase
    .from("quotes")
    .select("id")
    .eq("maintenance_request_id", requestId)
    .eq("status", "accepted")
    .maybeSingle();

  const payerId = payerRole === "tenant" ? request.tenant_id : request.landlord_id;

  const { error } = await supabase.from("payment_requests").insert({
    maintenance_request_id: requestId,
    quote_id: quote?.id,
    requested_by: profile.id,
    payer_id: payerId,
    payee_id: request.assigned_vendor_id,
    amount_cents: Math.round(amount * 100),
    note: note || null,
  });

  if (error) return { error: error.message };

  // If a vendor bills the tenant directly, the landlord (who isn't the
  // payer or payee here) has no other visibility into it -- post it to the
  // job's existing chat thread, which the landlord's already a member of,
  // rather than building a separate notification system.
  if (profile.role === "vendor" && payerRole === "tenant") {
    const { data: thread } = await supabase
      .from("chat_threads")
      .select("id")
      .eq("maintenance_request_id", requestId)
      .single();

    if (thread) {
      await supabase.from("chat_messages").insert({
        thread_id: thread.id,
        sender_id: profile.id,
        body: `Requested $${amount.toLocaleString()} from the tenant${note ? `: ${note}` : "."}`,
      });
    }
  }

  revalidatePath(path);
  return { error: null };
}

export async function cancelPaymentRequest(paymentRequestId: string, path: string): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("payment_requests")
    .update({ status: "cancelled" })
    .eq("id", paymentRequestId);

  if (error) return { error: error.message };

  revalidatePath(path);
  return { error: null };
}

export async function createPaymentRequestIntent(
  paymentRequestId: string,
): Promise<{ clientSecret: string | null; error: string | null }> {
  const profile = await getCurrentProfile();
  if (!profile) return { clientSecret: null, error: "Not signed in." };

  const supabase = await createClient();

  const { data: request } = await supabase
    .from("payment_requests")
    .select("id, amount_cents, status, stripe_payment_intent_id, payer_id")
    .eq("id", paymentRequestId)
    .eq("payer_id", profile.id)
    .single();

  if (!request) return { clientSecret: null, error: "Request not found." };
  if (request.status !== "pending") return { clientSecret: null, error: "This request is no longer open." };

  const stripe = getStripe();

  if (request.stripe_payment_intent_id) {
    try {
      const existing = await stripe.paymentIntents.retrieve(request.stripe_payment_intent_id);
      if (existing.status !== "succeeded" && existing.status !== "canceled") {
        return { clientSecret: existing.client_secret, error: null };
      }
    } catch {
      // Fall through and create a fresh one.
    }
  }

  let paymentIntent;
  try {
    paymentIntent = await stripe.paymentIntents.create({
      amount: request.amount_cents,
      currency: "usd",
      metadata: { type: "payment_request", payment_request_id: request.id },
    });
  } catch (err) {
    return { clientSecret: null, error: err instanceof Error ? err.message : "Could not start payment." };
  }

  // Not a plain .update(): the payer is never the request's `requested_by`,
  // and the only UPDATE policy on this table is scoped to the requester (for
  // cancelling). This RPC is a narrow, payer-scoped exception that touches
  // only this column -- see 0022_payment_request_intent_attach.sql.
  const { error } = await supabase.rpc("attach_payment_request_intent", {
    p_payment_request_id: paymentRequestId,
    p_intent_id: paymentIntent.id,
  });

  if (error) return { clientSecret: null, error: error.message };

  return { clientSecret: paymentIntent.client_secret, error: null };
}
