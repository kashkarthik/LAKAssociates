-- Vendor payouts: a Stripe Transfer from the landlord's connected account
-- balance to the vendor's, for a completed job's accepted quote amount.
-- Transfers succeed or fail synchronously on creation (unlike
-- PaymentIntents), so the row is inserted as 'succeeded' directly by the
-- landlord's own session; the webhook only needs to handle the rarer
-- reversal case. Flat landlord_id/vendor_id columns keep RLS to
-- single-column checks.

create table vendor_payouts (
  id uuid primary key default gen_random_uuid(),
  maintenance_request_id uuid not null references maintenance_requests(id),
  quote_id uuid not null references quotes(id),
  landlord_id uuid not null references profiles(id),
  vendor_id uuid not null references profiles(id),
  amount_cents int not null,
  stripe_transfer_id text unique,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table vendor_payouts enable row level security;

create policy "vendor_payouts_select_landlord" on vendor_payouts
  for select using (landlord_id = auth.uid());

create policy "vendor_payouts_insert_landlord" on vendor_payouts
  for insert with check (landlord_id = auth.uid());

create policy "vendor_payouts_select_vendor" on vendor_payouts
  for select using (vendor_id = auth.uid());
