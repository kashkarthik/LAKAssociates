-- Properties (one row per house/building a landlord manages) and units
-- nested under them (supports both single-family and multi-unit buildings).

create table properties (
  id uuid primary key default gen_random_uuid(),
  landlord_id uuid not null references profiles(id),
  name text not null,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state text not null,
  zip text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  unit_label text not null default 'Main',
  bedrooms int,
  bathrooms numeric(3,1),
  created_at timestamptz not null default now()
);

alter table properties enable row level security;
alter table units enable row level security;

create policy "properties_all_own" on properties
  for all using (landlord_id = auth.uid())
  with check (landlord_id = auth.uid());

create policy "units_select_landlord" on units
  for select using (
    exists (select 1 from properties p where p.id = units.property_id and p.landlord_id = auth.uid())
  );

create policy "units_insert_landlord" on units
  for insert with check (
    exists (select 1 from properties p where p.id = units.property_id and p.landlord_id = auth.uid())
  );

create policy "units_update_landlord" on units
  for update using (
    exists (select 1 from properties p where p.id = units.property_id and p.landlord_id = auth.uid())
  );

create policy "units_delete_landlord" on units
  for delete using (
    exists (select 1 from properties p where p.id = units.property_id and p.landlord_id = auth.uid())
  );
