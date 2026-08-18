-- Rent payments: a PaymentIntent record per attempt. Created (status
-- 'pending') by the tenant's own session when they start a payment; moved
-- to 'succeeded'/'failed' by the Stripe webhook (admin client, since
-- webhooks carry no user session). Flat tenant_id/landlord_id columns keep
-- RLS to single-column checks -- no cross-table recursion risk.

create table rent_payments (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid not null references leases(id),
  tenant_id uuid not null references profiles(id),
  landlord_id uuid not null references profiles(id),
  amount_cents int not null,
  application_fee_cents int not null default 0,
  stripe_payment_intent_id text not null unique,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table rent_payments enable row level security;

create policy "rent_payments_select_tenant" on rent_payments
  for select using (tenant_id = auth.uid());

create policy "rent_payments_insert_tenant" on rent_payments
  for insert with check (tenant_id = auth.uid());

create policy "rent_payments_select_landlord" on rent_payments
  for select using (landlord_id = auth.uid());
