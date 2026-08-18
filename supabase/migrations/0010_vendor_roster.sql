-- Phase 2: vendor roster. A landlord invites a specific vendor onto their
-- roster (mirrors the tenant-invite model) -- a vendor only ever sees jobs
-- from landlords who've added them, not every landlord's open jobs.

create table landlord_vendors (
  landlord_id uuid not null references profiles(id),
  vendor_id uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  primary key (landlord_id, vendor_id)
);

alter table landlord_vendors enable row level security;

create policy "landlord_vendors_all_landlord" on landlord_vendors
  for all using (landlord_id = auth.uid())
  with check (landlord_id = auth.uid());

create policy "landlord_vendors_select_vendor" on landlord_vendors
  for select using (vendor_id = auth.uid());

-- A vendor needs to read the landlord's profile (name) for rows on their
-- own roster, and a landlord needs to read a vendor's profile (name,
-- business name, categories) for rows on their roster. Both directions are
-- flat single-column checks against landlord_vendors -- no join through
-- leases/units/properties, so no recursion risk the way 0003 originally had.
create policy "profiles_select_via_roster" on profiles
  for select using (
    exists (
      select 1 from landlord_vendors lv
      where (lv.landlord_id = auth.uid() and lv.vendor_id = profiles.id)
         or (lv.vendor_id = auth.uid() and lv.landlord_id = profiles.id)
    )
  );
