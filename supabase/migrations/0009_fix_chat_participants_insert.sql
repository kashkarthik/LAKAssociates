-- Fixes a genuine chicken-and-egg case in chat_participants_insert: its
-- WITH CHECK subquery reads chat_threads, which is gated by chat_threads'
-- own SELECT policy (is_thread_participant) -- but the very first
-- participant being inserted for a brand-new thread can't already be a
-- participant. Same fix pattern as 0007/0008: move the check into a
-- SECURITY DEFINER function so it bypasses chat_threads'/maintenance_requests'
-- RLS internally instead of depending on rows this same statement is still
-- in the middle of creating.

create or replace function public.can_add_thread_participant(target_thread_id uuid, target_profile_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from chat_threads t
    join maintenance_requests mr on mr.id = t.maintenance_request_id
    where t.id = target_thread_id
      and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
      and target_profile_id in (mr.tenant_id, mr.landlord_id, mr.assigned_vendor_id)
  );
$$;

drop policy "chat_participants_insert" on chat_thread_participants;
create policy "chat_participants_insert" on chat_thread_participants
  for insert with check (can_add_thread_participant(thread_id, profile_id));
