-- Tenants can retract their own maintenance request (set status to
-- 'cancelled') but only while it's still unassigned -- once a vendor is
-- confirmed, retracting would leave the vendor mid-job with no record of
-- why. Landlord delete needs no new policy: maintenance_all_landlord is
-- already `for all`, which includes DELETE, and every related table
-- (maintenance_attachments, quotes, chat_threads -> chat_messages/
-- chat_thread_participants) already cascades on delete from Phase 1.

create policy "maintenance_update_tenant_retract" on maintenance_requests
  for update using (tenant_id = auth.uid() and assigned_vendor_id is null)
  with check (tenant_id = auth.uid() and assigned_vendor_id is null and status = 'cancelled');
