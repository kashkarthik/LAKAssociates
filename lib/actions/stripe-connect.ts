"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/roles";
import { getStripe } from "@/lib/stripe/server";
import type { ActionState } from "@/lib/actions/types";

// Used by both the landlord payments page (receiving rent) and the vendor
// payments page (receiving payouts) -- same Express-account onboarding flow
// either way, just a different returnPath to come back to.
export async function startStripeOnboarding(
  returnPath: string,
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  const profile = await getCurrentProfile();
  if (!profile || (profile.role !== "landlord" && profile.role !== "vendor")) {
    return { error: "Not signed in." };
  }

  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("stripe_accounts")
    .select("stripe_account_id")
    .eq("profile_id", profile.id)
    .maybeSingle();

  let accountId = existing?.stripe_account_id;
  const stripe = getStripe();

  if (!accountId) {
    let account;
    try {
      account = await stripe.accounts.create({
        type: "express",
        email: profile.email,
        capabilities: { transfers: { requested: true } },
      });
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Could not start onboarding." };
    }
    accountId = account.id;

    const { error } = await supabase
      .from("stripe_accounts")
      .insert({ profile_id: profile.id, stripe_account_id: accountId });
    if (error) return { error: error.message };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  let accountLink;
  try {
    accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${siteUrl}${returnPath}`,
      return_url: `${siteUrl}${returnPath}`,
      type: "account_onboarding",
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not start onboarding." };
  }

  redirect(accountLink.url);
}
