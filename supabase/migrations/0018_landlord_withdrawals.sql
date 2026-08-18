-- Landlord withdrawals: a Transfer from the platform's Stripe balance to
-- the landlord's own connected account. Needed because rent no longer
-- routes directly to the landlord (see 0016/0017 -- Stripe disallows
-- transfers between two connected accounts, so rent settles to the
-- platform balance and both this and vendor payouts draw from there
-- instead). The withdrawable amount is computed in application code as
-- (rent collected - vendor payouts made - prior withdrawals) so a landlord
-- can never withdraw more than their own share of the pooled balance.

create table landlord_withdrawals (
  id uuid primary key default gen_random_uuid(),
  landlord_id uuid not null references profiles(id),
  amount_cents int not null,
  stripe_transfer_id text unique,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table landlord_withdrawals enable row level security;

create policy "landlord_withdrawals_all_own" on landlord_withdrawals
  for all using (landlord_id = auth.uid())
  with check (landlord_id = auth.uid());
