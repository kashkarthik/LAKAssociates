-- Roles and user profiles. auth.users is managed by Supabase Auth;
-- profiles extends it with app-specific data (role, contact info).

create type user_role as enum ('landlord', 'tenant', 'vendor');
create type maintenance_category as enum (
  'plumbing', 'electrical', 'hvac', 'appliance', 'pest_control',
  'snow_ice_removal', 'landscaping', 'locks_security', 'general_handyman', 'other'
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  full_name text not null,
  phone text,
  email text not null,
  -- vendor-specific fields, unused until Phase 2
  vendor_categories maintenance_category[],
  vendor_business_name text,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

-- Everyone can read their own profile; landlords can read profiles of
-- tenants/vendors tied to their properties (needed to show names in the UI).
create policy "profiles_select_own" on profiles
  for select using (id = auth.uid());

-- Note: a "landlord can see their tenants' profiles" select policy is added
-- in 0003_leases.sql, once the leases/units/properties tables it depends on exist.

-- Users may update their own profile row (name/phone/etc.), but the
-- role column itself is protected separately below via a trigger, since
-- RLS policies can't restrict individual columns.
create policy "profiles_update_own" on profiles
  for update using (id = auth.uid())
  with check (id = auth.uid());

create function public.prevent_role_self_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role <> old.role and auth.role() <> 'service_role' then
    raise exception 'role cannot be changed by the user; contact the landlord/admin';
  end if;
  return new;
end;
$$;

create trigger on_profile_role_change
  before update on profiles
  for each row execute procedure public.prevent_role_self_change();

-- Auto-create a profile row when a new auth user is created.
-- Role/full_name are passed in via signup metadata (raw_user_meta_data),
-- set server-side only (see lib/actions/auth.ts) so a client can't self-assign role.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, email, phone)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'tenant'),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
