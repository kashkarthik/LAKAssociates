-- Venmo-style ad-hoc payment requests, tied to a maintenance job. A
-- landlord or the assigned vendor can request a specific amount + note
-- from either the tenant or the landlord; the payee is always the vendor
-- (every described use case -- "tenant pays vendor directly", "landlord
-- pays for tenant", "vendor bills tenant or landlord" -- ultimately routes
-- money to the vendor for the job).

create table payment_requests (
  id uuid primary key default gen_random_uuid(),
  maintenance_request_id uuid not null references maintenance_requests(id),
  quote_id uuid references quotes(id),
  requested_by uuid not null references profiles(id),
  payer_id uuid not null references profiles(id),
  payee_id uuid not null references profiles(id),
  amount_cents int not null,
  note text,
  status text not null default 'pending', -- pending | paid | cancelled
  stripe_payment_intent_id text unique,
  created_at timestamptz not null default now()
);

alter table payment_requests enable row level security;

create policy "payment_requests_select_requester" on payment_requests
  for select using (requested_by = auth.uid());

create policy "payment_requests_select_payer" on payment_requests
  for select using (payer_id = auth.uid());

create policy "payment_requests_select_payee" on payment_requests
  for select using (payee_id = auth.uid());

-- Only the request's landlord or its assigned vendor can create a request
-- against it -- a direct subquery (not a security-definer function) is
-- safe here since maintenance_requests' own policies never reference
-- payment_requests back, so there's no cycle.
create policy "payment_requests_insert" on payment_requests
  for insert with check (
    requested_by = auth.uid()
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = payment_requests.maintenance_request_id
        and (mr.landlord_id = auth.uid() or mr.assigned_vendor_id = auth.uid())
    )
  );

create policy "payment_requests_update_requester_cancel" on payment_requests
  for update using (requested_by = auth.uid() and status = 'pending')
  with check (requested_by = auth.uid());
