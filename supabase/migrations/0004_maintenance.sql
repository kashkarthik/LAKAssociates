-- Maintenance requests, their photo/file attachments, and a quotes table
-- reserved for Phase 2 (vendor quoting) so the schema doesn't need to
-- change shape when that role is activated.

create type maintenance_status as enum (
  'submitted', 'under_review', 'assigned', 'quote_pending',
  'confirmed', 'in_progress', 'completed', 'cancelled'
);

create type quote_status as enum ('pending', 'countered', 'accepted', 'rejected', 'withdrawn');

create table maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units(id),
  tenant_id uuid not null references profiles(id),
  -- Denormalized from units->properties so RLS policies below stay simple
  -- single-column checks instead of multi-table joins on every query.
  landlord_id uuid not null references profiles(id),
  assigned_vendor_id uuid references profiles(id), -- null until Phase 2
  category maintenance_category not null,
  title text not null,
  description text not null,
  status maintenance_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table maintenance_attachments (
  id uuid primary key default gen_random_uuid(),
  maintenance_request_id uuid not null references maintenance_requests(id) on delete cascade,
  uploaded_by uuid not null references profiles(id),
  storage_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

-- Phase 2: vendor quotes against a request. Table exists now so the
-- schema is ready, but no UI reads/writes it in Phase 1.
create table quotes (
  id uuid primary key default gen_random_uuid(),
  maintenance_request_id uuid not null references maintenance_requests(id) on delete cascade,
  vendor_id uuid not null references profiles(id),
  amount_cents int not null,
  notes text,
  status quote_status not null default 'pending',
  created_at timestamptz not null default now()
);

alter table maintenance_requests enable row level security;
alter table maintenance_attachments enable row level security;
alter table quotes enable row level security;

create function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger maintenance_requests_updated_at
  before update on maintenance_requests
  for each row execute procedure public.set_updated_at();

-- Tenant: full access to their own requests. Landlord: full access to
-- requests on their properties. Vendor visibility is added in Phase 2.
create policy "maintenance_select_tenant" on maintenance_requests
  for select using (tenant_id = auth.uid());

create policy "maintenance_insert_tenant" on maintenance_requests
  for insert with check (
    tenant_id = auth.uid()
    and exists (
      select 1 from leases l
      where l.unit_id = maintenance_requests.unit_id
        and l.tenant_id = auth.uid()
        and l.status = 'active'
    )
  );

create policy "maintenance_all_landlord" on maintenance_requests
  for all using (landlord_id = auth.uid())
  with check (landlord_id = auth.uid());

create policy "maintenance_attachments_select" on maintenance_attachments
  for select using (
    exists (
      select 1 from maintenance_requests mr
      where mr.id = maintenance_attachments.maintenance_request_id
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
    )
  );

create policy "maintenance_attachments_insert" on maintenance_attachments
  for insert with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = maintenance_attachments.maintenance_request_id
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
    )
  );

-- Quotes RLS (Phase 2 shape, harmless to enable now: only the owning
-- vendor and the request's landlord can ever see a given quote).
create policy "quotes_select" on quotes
  for select using (
    vendor_id = auth.uid()
    or exists (
      select 1 from maintenance_requests mr
      where mr.id = quotes.maintenance_request_id and mr.landlord_id = auth.uid()
    )
  );

create policy "quotes_insert_vendor" on quotes
  for insert with check (vendor_id = auth.uid());

create policy "quotes_update" on quotes
  for update using (
    vendor_id = auth.uid()
    or exists (
      select 1 from maintenance_requests mr
      where mr.id = quotes.maintenance_request_id and mr.landlord_id = auth.uid()
    )
  );
