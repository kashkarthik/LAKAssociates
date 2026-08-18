import { NextResponse, type NextRequest } from "next/server";
import { getStripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type Stripe from "stripe";

type AdminClient = ReturnType<typeof createAdminClient>;

// Auto-forwards a paid payment_request to its vendor (payee) from the
// platform balance and closes out the job, mirroring what the landlord's
// manual "Complete job & pay" button does -- this is the same settlement,
// just triggered by whoever actually paid (tenant, landlord, or the
// landlord paying via the direct flow) rather than always the landlord.
// Best-effort: if the vendor's payout account isn't ready, the payment
// itself still succeeded and stays marked 'paid' -- the landlord can still
// complete the payout manually later via the existing flow.
async function settlePaymentRequest(admin: AdminClient, stripePaymentIntentId: string) {
  const { data: paymentRequest } = await admin
    .from("payment_requests")
    .select("id, maintenance_request_id, quote_id, payee_id, amount_cents")
    .eq("stripe_payment_intent_id", stripePaymentIntentId)
    .single();

  if (!paymentRequest || !paymentRequest.quote_id) return;

  const { data: existingPayout } = await admin
    .from("vendor_payouts")
    .select("id")
    .eq("quote_id", paymentRequest.quote_id)
    .maybeSingle();
  if (existingPayout) return;

  const { data: request } = await admin
    .from("maintenance_requests")
    .select("landlord_id")
    .eq("id", paymentRequest.maintenance_request_id)
    .single();
  if (!request) return;

  const { data: vendorStripe } = await admin
    .from("stripe_accounts")
    .select("stripe_account_id, payouts_enabled")
    .eq("profile_id", paymentRequest.payee_id)
    .maybeSingle();
  if (!vendorStripe?.payouts_enabled) return;

  try {
    const transfer = await getStripe().transfers.create({
      amount: paymentRequest.amount_cents,
      currency: "usd",
      destination: vendorStripe.stripe_account_id,
    });

    await admin.from("vendor_payouts").insert({
      maintenance_request_id: paymentRequest.maintenance_request_id,
      quote_id: paymentRequest.quote_id,
      landlord_id: request.landlord_id,
      vendor_id: paymentRequest.payee_id,
      amount_cents: paymentRequest.amount_cents,
      stripe_transfer_id: transfer.id,
      status: "succeeded",
    });

    await admin
      .from("maintenance_requests")
      .update({ status: "completed" })
      .eq("id", paymentRequest.maintenance_request_id);
  } catch {
    // Transfer failed (e.g. platform balance not settled yet) -- payment_request
    // stays 'paid', landlord can complete the payout manually later.
  }
}

// Stripe webhooks arrive with no user session -- signature verification
// (via the raw body) is the only authentication, so every write here goes
// through the admin client rather than the cookie-based server client.
export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const admin = createAdminClient();

  switch (event.type) {
    case "account.updated": {
      const account = event.data.object as Stripe.Account;
      await admin
        .from("stripe_accounts")
        .update({
          payouts_enabled: account.payouts_enabled ?? false,
          details_submitted: account.details_submitted ?? false,
        })
        .eq("stripe_account_id", account.id);
      break;
    }
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const status = event.type === "payment_intent.succeeded" ? "succeeded" : "failed";

      if (paymentIntent.metadata?.type === "payment_request") {
        await admin
          .from("payment_requests")
          .update({ status: status === "succeeded" ? "paid" : "failed" })
          .eq("stripe_payment_intent_id", paymentIntent.id);

        if (status === "succeeded") {
          await settlePaymentRequest(admin, paymentIntent.id);
        }
      } else {
        await admin
          .from("rent_payments")
          .update({ status })
          .eq("stripe_payment_intent_id", paymentIntent.id);
      }
      break;
    }
    case "transfer.reversed": {
      const transfer = event.data.object as Stripe.Transfer;
      await admin
        .from("vendor_payouts")
        .update({ status: "reversed" })
        .eq("stripe_transfer_id", transfer.id);
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
