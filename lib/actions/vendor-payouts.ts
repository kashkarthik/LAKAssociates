"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/roles";
import { getStripe } from "@/lib/stripe/server";
import type { ActionState } from "@/lib/actions/types";

// Transfers funds from the platform's own Stripe balance (funded by rent
// payments -- see lib/actions/rent-payments.ts) to the vendor's connected
// account, for the accepted quote on a completed job. Also flips the
// request to 'completed'. A landlord-only action.
//
// This is deliberately NOT sourced from the landlord's connected account:
// Stripe doesn't allow transfers directly between two connected accounts
// (confirmed live). The platform balance is the only account both a
// landlord's rent and a vendor's payout can legitimately move through.
export async function payVendorForJob(
  requestId: string,
  quoteId: string,
  path: string,
): Promise<ActionState> {
  const landlord = await requireRole("landlord");
  const supabase = await createClient();

  const { data: quote } = await supabase
    .from("quotes")
    .select("vendor_id, amount_cents, status")
    .eq("id", quoteId)
    .eq("maintenance_request_id", requestId)
    .single();

  if (!quote) return { error: "Quote not found." };
  if (quote.status !== "accepted") return { error: "This quote hasn't been accepted." };

  const { data: existingPayout } = await supabase
    .from("vendor_payouts")
    .select("id")
    .eq("quote_id", quoteId)
    .maybeSingle();
  if (existingPayout) return { error: "This job has already been paid out." };

  const admin = createAdminClient();
  const { data: vendorStripe } = await admin
    .from("stripe_accounts")
    .select("stripe_account_id, payouts_enabled")
    .eq("profile_id", quote.vendor_id)
    .maybeSingle();

  if (!vendorStripe?.payouts_enabled) {
    return { error: "This vendor hasn't finished connecting their payout account yet." };
  }

  const stripe = getStripe();
  let transfer;
  try {
    transfer = await stripe.transfers.create({
      amount: quote.amount_cents,
      currency: "usd",
      destination: vendorStripe.stripe_account_id,
    });
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Could not send payout -- check the platform account balance.",
    };
  }

  const { error: payoutError } = await supabase.from("vendor_payouts").insert({
    maintenance_request_id: requestId,
    quote_id: quoteId,
    landlord_id: landlord.id,
    vendor_id: quote.vendor_id,
    amount_cents: quote.amount_cents,
    stripe_transfer_id: transfer.id,
    status: "succeeded",
  });
  if (payoutError) return { error: payoutError.message };

  const { error: requestError } = await supabase
    .from("maintenance_requests")
    .update({ status: "completed" })
    .eq("id", requestId);
  if (requestError) return { error: requestError.message };

  revalidatePath(path);
  return { error: null };
}
