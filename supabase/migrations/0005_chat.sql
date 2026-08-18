-- Chat: one thread per maintenance request in Phase 1 (tenant + landlord).
-- Phase 2 adds a vendor to chat_thread_participants once a quote is
-- accepted -- no schema change needed, just an additional row.

create table chat_threads (
  id uuid primary key default gen_random_uuid(),
  maintenance_request_id uuid references maintenance_requests(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table chat_thread_participants (
  thread_id uuid not null references chat_threads(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  primary key (thread_id, profile_id)
);

create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references chat_threads(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  body text,
  storage_path text,
  created_at timestamptz not null default now()
);

alter table chat_threads enable row level security;
alter table chat_thread_participants enable row level security;
alter table chat_messages enable row level security;

create policy "chat_threads_select_participant" on chat_threads
  for select using (
    exists (
      select 1 from chat_thread_participants p
      where p.thread_id = chat_threads.id and p.profile_id = auth.uid()
    )
  );

-- Threads are created server-side (via a Server Action using the landlord's
-- or tenant's own session) whenever a maintenance request is created.
create policy "chat_threads_insert_participant_to_be" on chat_threads
  for insert with check (
    exists (
      select 1 from maintenance_requests mr
      where mr.id = chat_threads.maintenance_request_id
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
    )
  );

create policy "chat_participants_select_own_thread" on chat_thread_participants
  for select using (
    exists (
      select 1 from chat_thread_participants me
      where me.thread_id = chat_thread_participants.thread_id and me.profile_id = auth.uid()
    )
  );

-- Restricted to the request's own tenant/landlord/(Phase 2) assigned vendor
-- -- not just "inserted by the tenant or landlord" -- so neither side can
-- add an arbitrary third profile_id into a private thread.
create policy "chat_participants_insert" on chat_thread_participants
  for insert with check (
    exists (
      select 1 from chat_threads t
      join maintenance_requests mr on mr.id = t.maintenance_request_id
      where t.id = chat_thread_participants.thread_id
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
        and chat_thread_participants.profile_id in (mr.tenant_id, mr.landlord_id, mr.assigned_vendor_id)
    )
  );

create policy "chat_messages_select_participant" on chat_messages
  for select using (
    exists (
      select 1 from chat_thread_participants p
      where p.thread_id = chat_messages.thread_id and p.profile_id = auth.uid()
    )
  );

create policy "chat_messages_insert_participant" on chat_messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from chat_thread_participants p
      where p.thread_id = chat_messages.thread_id and p.profile_id = auth.uid()
    )
  );

alter publication supabase_realtime add table chat_messages;
