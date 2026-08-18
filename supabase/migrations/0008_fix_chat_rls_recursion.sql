-- Fixes infinite RLS recursion on chat_thread_participants:
-- chat_participants_select_own_thread's policy subqueried
-- chat_thread_participants itself ("am I a participant of this row's
-- thread?" checked via a self-join on the very table being protected),
-- which Postgres flags as recursion the same way the leases/units/
-- properties cycle did in 0007. Same fix: move the self-check into a
-- SECURITY DEFINER function so it bypasses RLS internally instead of
-- re-triggering the policy it's part of.

create or replace function public.is_thread_participant(target_thread_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from chat_thread_participants
    where thread_id = target_thread_id and profile_id = auth.uid()
  );
$$;

drop policy "chat_participants_select_own_thread" on chat_thread_participants;
create policy "chat_participants_select_own_thread" on chat_thread_participants
  for select using (is_thread_participant(thread_id));

-- Not strictly required (these two never self-referenced), but switched to
-- the same function for consistency now that it exists.
drop policy "chat_threads_select_participant" on chat_threads;
create policy "chat_threads_select_participant" on chat_threads
  for select using (is_thread_participant(id));

drop policy "chat_messages_select_participant" on chat_messages;
create policy "chat_messages_select_participant" on chat_messages
  for select using (is_thread_participant(thread_id));

drop policy "chat_messages_insert_participant" on chat_messages;
create policy "chat_messages_insert_participant" on chat_messages
  for insert with check (sender_id = auth.uid() and is_thread_participant(thread_id));
