-- Lease documents (and other property-level files), plus the Supabase
-- Storage buckets/policies for everything files-related in the app.

create table documents (
  id uuid primary key default gen_random_uuid(),
  lease_id uuid references leases(id) on delete cascade,
  property_id uuid references properties(id),
  uploaded_by uuid not null references profiles(id),
  doc_type text not null default 'lease',
  storage_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

alter table documents enable row level security;

create policy "documents_select_tenant" on documents
  for select using (
    exists (select 1 from leases l where l.id = documents.lease_id and l.tenant_id = auth.uid())
  );

create policy "documents_all_landlord" on documents
  for all using (
    uploaded_by = auth.uid()
    or exists (
      select 1 from leases l
      join units u on u.id = l.unit_id
      join properties p on p.id = u.property_id
      where l.id = documents.lease_id and p.landlord_id = auth.uid()
    )
    or exists (select 1 from properties p where p.id = documents.property_id and p.landlord_id = auth.uid())
  )
  with check (uploaded_by = auth.uid());

-- Storage buckets. Files are kept private; access is via short-lived
-- signed URLs generated server-side after the RLS-equivalent storage
-- policies below confirm the requester is allowed to read the object.
insert into storage.buckets (id, name, public) values
  ('lease-documents', 'lease-documents', false),
  ('maintenance-attachments', 'maintenance-attachments', false),
  ('chat-attachments', 'chat-attachments', false);

-- Convention: objects are stored under `${landlord_id}/${...}` so a simple
-- path-prefix check is enough to scope access without extra joins.
create policy "lease_documents_landlord_rw" on storage.objects
  for all using (
    bucket_id = 'lease-documents' and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'lease-documents' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "lease_documents_tenant_read" on storage.objects
  for select using (
    bucket_id = 'lease-documents'
    and exists (
      select 1 from documents d
      join leases l on l.id = d.lease_id
      where d.storage_path = storage.objects.name and l.tenant_id = auth.uid()
    )
  );

-- Convention: objects are stored under `${maintenance_request_id}/${filename}`,
-- checked directly against the request (not the attachment row) so the
-- policy also covers the initial upload, before any DB row exists yet.
create policy "maintenance_attachments_rw" on storage.objects
  for all using (
    bucket_id = 'maintenance-attachments'
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = (storage.foldername(name))[1]::uuid
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
    )
  )
  with check (
    bucket_id = 'maintenance-attachments'
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = (storage.foldername(name))[1]::uuid
        and (mr.tenant_id = auth.uid() or mr.landlord_id = auth.uid())
    )
  );

-- Convention: objects are stored under `${thread_id}/${filename}`, checked
-- against thread participation directly (not the message row) for the
-- same before-insert reason as above.
create policy "chat_attachments_rw" on storage.objects
  for all using (
    bucket_id = 'chat-attachments'
    and exists (
      select 1 from chat_thread_participants p
      where p.thread_id = (storage.foldername(name))[1]::uuid and p.profile_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'chat-attachments'
    and exists (
      select 1 from chat_thread_participants p
      where p.thread_id = (storage.foldername(name))[1]::uuid and p.profile_id = auth.uid()
    )
  );
