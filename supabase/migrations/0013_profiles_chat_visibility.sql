-- Once a vendor is accepted onto a maintenance request's chat thread, they
-- and the tenant have no RLS path to read each other's profile (only
-- landlord<->tenant and landlord<->vendor visibility existed before this),
-- so their names would render as "Someone" in ChatThread. General fix:
-- anyone who shares a chat thread with you can see your profile.

create or replace function public.shares_chat_thread_with(target_profile_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from chat_thread_participants me
    join chat_thread_participants them on them.thread_id = me.thread_id
    where me.profile_id = auth.uid() and them.profile_id = target_profile_id
  );
$$;

create policy "profiles_select_chat_participant" on profiles
  for select using (shares_chat_thread_with(id));
