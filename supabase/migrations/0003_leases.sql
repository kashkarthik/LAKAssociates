-- Leases tie a tenant to a unit for a period at a given rent amount.

create table leases (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units(id) on delete cascade,
  tenant_id uuid not null references profiles(id),
  start_date date not null,
  end_date date,
  monthly_rent_cents int not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

alter table leases enable row level security;

create policy "leases_select_tenant" on leases
  for select using (tenant_id = auth.uid());

create policy "leases_all_landlord" on leases
  for all using (
    exists (
      select 1 from units u
      join properties p on p.id = u.property_id
      where u.id = leases.unit_id and p.landlord_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from units u
      join properties p on p.id = u.property_id
      where u.id = leases.unit_id and p.landlord_id = auth.uid()
    )
  );

-- Now that leases/units/properties exist, allow a landlord to read the
-- profile of any tenant they have a lease with (needed to show tenant
-- names/contact info in the landlord UI).
create policy "profiles_select_landlord_visible" on profiles
  for select using (
    exists (
      select 1 from leases l
      join units u on u.id = l.unit_id
      join properties p on p.id = u.property_id
      where p.landlord_id = auth.uid() and l.tenant_id = profiles.id
    )
  );

-- Mirror of profiles_select_landlord_visible: a tenant can read the profile
-- of the landlord on their own lease (needed to show the landlord's name in
-- chat -- without this, only the landlord->tenant direction works and the
-- tenant sees the landlord's messages labeled "Someone").
create policy "profiles_select_tenant_visible_landlord" on profiles
  for select using (
    exists (
      select 1 from leases l
      join units u on u.id = l.unit_id
      join properties p on p.id = u.property_id
      where l.tenant_id = auth.uid() and p.landlord_id = profiles.id
    )
  );

-- Tenants otherwise have no visibility into units/properties at all (those
-- tables only carry landlord-scoped policies from 0002_properties_units.sql).
-- Without these, a tenant's own dashboard and maintenance-request
-- submission -- both of which read their unit's property/landlord under the
-- tenant's own session -- would silently get zero rows back from RLS.
create policy "units_select_tenant" on units
  for select using (
    exists (select 1 from leases l where l.unit_id = units.id and l.tenant_id = auth.uid())
  );

create policy "properties_select_tenant" on properties
  for select using (
    exists (
      select 1 from leases l
      join units u on u.id = l.unit_id
      where u.property_id = properties.id and l.tenant_id = auth.uid()
    )
  );
