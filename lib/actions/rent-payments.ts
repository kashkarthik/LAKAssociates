"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/roles";
import { getStripe } from "@/lib/stripe/server";

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

export async function createRentPaymentIntent(): Promise<{
  clientSecret: string | null;
  error: string | null;
  alreadyPaid?: boolean;
}> {
  const tenant = await requireRole("tenant");
  const supabase = await createClient();

  const { data: lease } = await supabase
    .from("leases")
    .select("id, unit_id, monthly_rent_cents")
    .eq("tenant_id", tenant.id)
    .eq("status", "active")
    .maybeSingle();

  if (!lease) return { clientSecret: null, error: "No active lease found." };

  const period = currentPeriod();

  // Rent is closed out per calendar month: once a payment for this
  // lease+period has succeeded, don't offer to pay again (or let a stray
  // retry double-charge) -- the unique index on (lease_id, period) where
  // status='succeeded' backs this up at the DB level too.
  const { data: alreadyPaid } = await supabase
    .from("rent_payments")
    .select("id")
    .eq("lease_id", lease.id)
    .eq("period", period)
    .eq("status", "succeeded")
    .maybeSingle();

  if (alreadyPaid) return { clientSecret: null, error: null, alreadyPaid: true };

  const { data: unit } = await supabase
    .from("units")
    .select("property_id")
    .eq("id", lease.unit_id)
    .single();

  const { data: property } = unit
    ? await supabase.from("properties").select("landlord_id").eq("id", unit.property_id).single()
    : { data: null };

  if (!property) return { clientSecret: null, error: "Could not determine your landlord." };

  // Admin client: a tenant has no RLS visibility into their landlord's
  // stripe_accounts row (and shouldn't, generally) -- this is a narrow,
  // server-only check of a single boolean to decide whether to proceed,
  // not data exposed back to the client.
  const admin = createAdminClient();
  const { data: landlordStripe } = await admin
    .from("stripe_accounts")
    .select("stripe_account_id, payouts_enabled")
    .eq("profile_id", property.landlord_id)
    .maybeSingle();

  if (!landlordStripe?.payouts_enabled) {
    return { clientSecret: null, error: "Your landlord hasn't finished setting up payments yet." };
  }

  const stripe = getStripe();

  // Reuse an existing pending PaymentIntent for this lease+period rather
  // than creating a new one every time this runs -- otherwise a page
  // revisit/refresh (or React Strict Mode's intentional double-invoke of
  // effects in dev, which is exactly what surfaced this) creates a fresh
  // orphaned PaymentIntent + rent_payments row each time.
  const { data: existingPending } = await supabase
    .from("rent_payments")
    .select("stripe_payment_intent_id")
    .eq("tenant_id", tenant.id)
    .eq("lease_id", lease.id)
    .eq("period", period)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .maybeSingle();

  if (existingPending) {
    try {
      const existing = await stripe.paymentIntents.retrieve(existingPending.stripe_payment_intent_id);
      if (existing.status !== "succeeded" && existing.status !== "canceled") {
        return { clientSecret: existing.client_secret, error: null };
      }
    } catch {
      // Fall through and create a fresh one if the stored PaymentIntent id
      // is no longer retrievable for some reason.
    }
  }

  // No `transfer_data.destination` here: Stripe doesn't allow transfers
  // directly between two connected accounts (confirmed live -- vendor
  // payouts hit exactly that wall), so money can't route landlord-account
  // -> vendor-account either. Rent settles to the platform's own balance
  // instead; the landlord withdraws from there (lib/actions/withdrawals.ts)
  // and vendor payouts are separate transfers from the same platform
  // balance (lib/actions/vendor-payouts.ts) -- never account-to-account.
  let paymentIntent;
  try {
    paymentIntent = await stripe.paymentIntents.create({
      amount: lease.monthly_rent_cents,
      currency: "usd",
      metadata: { lease_id: lease.id, tenant_id: tenant.id, landlord_id: property.landlord_id, period },
    });
  } catch (err) {
    return { clientSecret: null, error: err instanceof Error ? err.message : "Could not start payment." };
  }

  const { error } = await supabase.from("rent_payments").insert({
    lease_id: lease.id,
    tenant_id: tenant.id,
    landlord_id: property.landlord_id,
    amount_cents: lease.monthly_rent_cents,
    stripe_payment_intent_id: paymentIntent.id,
    period,
  });

  if (error) return { clientSecret: null, error: error.message };

  return { clientSecret: paymentIntent.client_secret, error: null };
}
