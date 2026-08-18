-- Stripe Connect Express accounts for landlords (receiving rent) and
-- vendors (receiving payouts). One row per profile that's started
-- onboarding. RLS is a flat single-column check -- no cross-table
-- subquery, so no recursion risk.

create table stripe_accounts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id),
  stripe_account_id text not null unique,
  payouts_enabled boolean not null default false,
  details_submitted boolean not null default false,
  created_at timestamptz not null default now()
);

alter table stripe_accounts enable row level security;

create policy "stripe_accounts_all_own" on stripe_accounts
  for all using (profile_id = auth.uid())
  with check (profile_id = auth.uid());
