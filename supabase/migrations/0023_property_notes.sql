-- Landlord-private notes on a property (e.g. gate codes, owner contact
-- details, things a landlord jots down that are none of a tenant's
-- business) were previously a plain `notes` column on `properties` --
-- which a tenant has SELECT access to via properties_select_tenant. RLS is
-- row-level, not column-level, so any future tenant-facing query that did
-- `select("*")` on properties (easy mistake, one already exists on the
-- landlord property detail page) would silently leak it. Moving notes to
-- their own table with NO tenant policy at all closes this by
-- construction -- a tenant can never read it regardless of what any future
-- query selects, not just by app-code discipline.

create table property_notes (
  property_id uuid primary key references properties(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

alter table property_notes enable row level security;

create policy "property_notes_all_landlord" on property_notes
  for all using (
    exists (select 1 from properties p where p.id = property_notes.property_id and p.landlord_id = auth.uid())
  )
  with check (
    exists (select 1 from properties p where p.id = property_notes.property_id and p.landlord_id = auth.uid())
  );

insert into property_notes (property_id, notes)
select id, notes from properties where notes is not null and notes <> '';

alter table properties drop column notes;
