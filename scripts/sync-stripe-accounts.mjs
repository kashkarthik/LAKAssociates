import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const { data: accounts } = await supabase.from("stripe_accounts").select("*");

for (const row of accounts) {
  const account = await stripe.accounts.retrieve(row.stripe_account_id);
  const { error } = await supabase
    .from("stripe_accounts")
    .update({
      payouts_enabled: account.payouts_enabled ?? false,
      details_submitted: account.details_submitted ?? false,
    })
    .eq("id", row.id);
  console.log(row.stripe_account_id, "->", account.payouts_enabled, account.details_submitted, error);
}
