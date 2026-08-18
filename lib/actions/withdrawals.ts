"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/roles";
import { getStripe } from "@/lib/stripe/server";
import type { ActionState } from "@/lib/actions/types";
import type { createClient as createServerClient } from "@/lib/supabase/server";

type SupabaseServer = Awaited<ReturnType<typeof createServerClient>>;

// (rent collected - vendor payouts made - prior withdrawals), all scoped
// to this landlord -- the ceiling on what they're allowed to withdraw from
// the platform's pooled Stripe balance.
export async function getAvailableBalanceCents(
  supabase: SupabaseServer,
  landlordId: string,
): Promise<number> {
  const [{ data: rent }, { data: payouts }, { data: withdrawals }] = await Promise.all([
    supabase
      .from("rent_payments")
      .select("amount_cents")
      .eq("landlord_id", landlordId)
      .eq("status", "succeeded"),
    supabase
      .from("vendor_payouts")
      .select("amount_cents")
      .eq("landlord_id", landlordId)
      .eq("status", "succeeded"),
    supabase
      .from("landlord_withdrawals")
      .select("amount_cents")
      .eq("landlord_id", landlordId)
      .eq("status", "succeeded"),
  ]);

  const sum = (rows: { amount_cents: number }[] | null) =>
    (rows ?? []).reduce((total, r) => total + r.amount_cents, 0);

  return sum(rent) - sum(payouts) - sum(withdrawals);
}

export async function withdrawToMyAccount(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const amount = Number(formData.get("amount") ?? "");
  if (!amount || amount <= 0) return { error: "Enter a valid amount." };
  const amountCents = Math.round(amount * 100);

  const available = await getAvailableBalanceCents(supabase, landlord.id);
  if (amountCents > available) {
    return { error: `You can withdraw up to $${(available / 100).toLocaleString()}.` };
  }

  const admin = createAdminClient();
  const { data: landlordStripe } = await admin
    .from("stripe_accounts")
    .select("stripe_account_id, payouts_enabled")
    .eq("profile_id", landlord.id)
    .maybeSingle();

  if (!landlordStripe?.payouts_enabled) {
    return { error: "Finish connecting your payout account first." };
  }

  const stripe = getStripe();
  let transfer;
  try {
    transfer = await stripe.transfers.create({
      amount: amountCents,
      currency: "usd",
      destination: landlordStripe.stripe_account_id,
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not withdraw -- check the platform balance.",
    };
  }

  const { error } = await supabase.from("landlord_withdrawals").insert({
    landlord_id: landlord.id,
    amount_cents: amountCents,
    stripe_transfer_id: transfer.id,
    status: "succeeded",
  });
  if (error) return { error: error.message };

  revalidatePath("/landlord/payments");
  return { error: null };
}
