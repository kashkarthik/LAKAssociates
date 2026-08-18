-- Fixes infinite RLS recursion from 0003_leases.sql: leases_all_landlord
-- subqueries units/properties, while properties_select_tenant and
-- units_select_tenant subquery leases -- each side's policy triggers RLS
-- evaluation on the other table, which triggers it back, forever.
--
-- Standard fix: move each cross-table check into a SECURITY DEFINER
-- function. Such a function runs with its owner's privileges (the role
-- that ran these migrations, which owns the tables) rather than the
-- calling user's -- and Postgres exempts a table's owner from its own RLS
-- policies by default, so the query inside the function bypasses RLS
-- entirely instead of re-triggering it. That's what breaks the cycle.

create or replace function public.is_landlord_of_unit(target_unit_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from units u
    join properties p on p.id = u.property_id
    where u.id = target_unit_id and p.landlord_id = auth.uid()
  );
$$;

create or replace function public.is_tenant_of_unit(target_unit_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from leases where unit_id = target_unit_id and tenant_id = auth.uid()
  );
$$;

create or replace function public.is_tenant_of_property(target_property_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from leases l
    join units u on u.id = l.unit_id
    where u.property_id = target_property_id and l.tenant_id = auth.uid()
  );
$$;

create or replace function public.is_landlord_of_tenant(target_tenant_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from leases l
    join units u on u.id = l.unit_id
    join properties p on p.id = u.property_id
    where p.landlord_id = auth.uid() and l.tenant_id = target_tenant_id
  );
$$;

create or replace function public.is_tenant_of_landlord(target_landlord_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from leases l
    join units u on u.id = l.unit_id
    join properties p on p.id = u.property_id
    where l.tenant_id = auth.uid() and p.landlord_id = target_landlord_id
  );
$$;

drop policy "leases_all_landlord" on leases;
create policy "leases_all_landlord" on leases
  for all using (is_landlord_of_unit(unit_id))
  with check (is_landlord_of_unit(unit_id));

drop policy "units_select_tenant" on units;
create policy "units_select_tenant" on units
  for select using (is_tenant_of_unit(id));

drop policy "properties_select_tenant" on properties;
create policy "properties_select_tenant" on properties
  for select using (is_tenant_of_property(id));

drop policy "profiles_select_landlord_visible" on profiles;
create policy "profiles_select_landlord_visible" on profiles
  for select using (is_landlord_of_tenant(id));

drop policy "profiles_select_tenant_visible_landlord" on profiles;
create policy "profiles_select_tenant_visible_landlord" on profiles
  for select using (is_tenant_of_landlord(id));
