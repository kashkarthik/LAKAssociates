-- Vendor visibility into maintenance_requests/units/properties: a vendor can
-- see a request (and its unit/property) if it's already assigned to them,
-- if they've already quoted it, or if it's still open and they're on the
-- landlord's roster with a matching service category. Written as SECURITY
-- DEFINER functions from the start (per the Phase 1 RLS-recursion lesson)
-- since these checks cross into quotes/landlord_vendors/profiles.

create or replace function public.vendor_can_view_request(target_request_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from maintenance_requests mr
    where mr.id = target_request_id
      and (
        mr.assigned_vendor_id = auth.uid()
        or exists (
          select 1 from quotes q
          where q.maintenance_request_id = mr.id and q.vendor_id = auth.uid()
        )
        or (
          mr.assigned_vendor_id is null
          and mr.status not in ('completed', 'cancelled')
          and exists (
            select 1 from landlord_vendors lv
            where lv.landlord_id = mr.landlord_id and lv.vendor_id = auth.uid()
          )
          and exists (
            select 1 from profiles p
            where p.id = auth.uid() and mr.category = any(p.vendor_categories)
          )
        )
      )
  );
$$;

create policy "maintenance_select_vendor" on maintenance_requests
  for select using (vendor_can_view_request(id));

create or replace function public.vendor_can_view_unit(target_unit_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from maintenance_requests mr
    where mr.unit_id = target_unit_id and vendor_can_view_request(mr.id)
  );
$$;

create policy "units_select_vendor" on units
  for select using (vendor_can_view_unit(id));

create or replace function public.vendor_can_view_property(target_property_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from maintenance_requests mr
    join units u on u.id = mr.unit_id
    where u.property_id = target_property_id and vendor_can_view_request(mr.id)
  );
$$;

create policy "properties_select_vendor" on properties
  for select using (vendor_can_view_property(id));
