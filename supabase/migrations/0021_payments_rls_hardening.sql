-- RLS hardening pass across every Phase 2 payments table. All of these
-- policies were "does this row belong to me" checks that never verified
-- the row's OTHER fields were structurally consistent with reality --
-- fine for non-financial tables, not fine here. Found via a full audit
-- (self-review + independent agent cross-check) after the payment system
-- went live in sandbox.

-- ============ rent_payments ============
-- Previously: a tenant could insert a row with ANY landlord_id, amount, or
-- status (including 'succeeded') for their own tenant_id -- since
-- getAvailableBalanceCents() sums 'succeeded' rent_payments per landlord
-- with no cross-check against Stripe, a fabricated succeeded row would
-- directly inflate a landlord's withdrawable balance and let them pull
-- real money out of the pooled platform Stripe balance. Now: only
-- 'pending' can ever be inserted by a tenant (status only ever advances to
-- 'succeeded'/'failed' via the webhook's admin client), and landlord_id/
-- amount_cents must match the tenant's actual active lease.

drop policy "rent_payments_insert_tenant" on rent_payments;
create policy "rent_payments_insert_tenant" on rent_payments
  for insert with check (
    tenant_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from leases l
      join units u on u.id = l.unit_id
      join properties p on p.id = u.property_id
      where l.id = rent_payments.lease_id
        and l.tenant_id = auth.uid()
        and l.status = 'active'
        and p.landlord_id = rent_payments.landlord_id
        and l.monthly_rent_cents = rent_payments.amount_cents
    )
  );

-- ============ vendor_payouts ============
-- Previously: a landlord could insert a row with any quote_id/vendor_id/
-- amount/status for their own landlord_id -- including onto a DIFFERENT
-- landlord's job (only landlord_id was checked, not that they own the
-- maintenance_request/quote), or a fabricated 'succeeded' row with a
-- mismatched amount that permanently blocks the real payout (payVendorForJob's
-- existingPayout check is keyed on quote_id). Now: the request must
-- belong to this landlord, and vendor_id/amount_cents must match the
-- job's actual accepted quote exactly.
--
-- Residual, accepted risk: RLS can't verify a Stripe Transfer really
-- happened (Transfers are synchronous, so the app inserts 'succeeded'
-- directly after a real API success) -- a landlord could still insert a
-- structurally-valid but fabricated 'succeeded' row for their OWN real
-- job/vendor, which would be a business dispute with their own vendor,
-- not cross-party fund theft. Fully closing that needs vendor_payouts
-- creation to move to webhook-verified events only; flagged as a known
-- follow-up rather than done here.

drop policy "vendor_payouts_insert_landlord" on vendor_payouts;
create policy "vendor_payouts_insert_landlord" on vendor_payouts
  for insert with check (
    landlord_id = auth.uid()
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = vendor_payouts.maintenance_request_id and mr.landlord_id = auth.uid()
    )
    and exists (
      select 1 from quotes q
      where q.id = vendor_payouts.quote_id
        and q.maintenance_request_id = vendor_payouts.maintenance_request_id
        and q.status = 'accepted'
        and q.vendor_id = vendor_payouts.vendor_id
        and q.amount_cents = vendor_payouts.amount_cents
    )
  );

-- ============ stripe_accounts ============
-- Previously `for all`: a user could UPDATE their own payouts_enabled/
-- details_submitted directly, self-declaring Stripe onboarding complete
-- without it being true -- these two columns are meant to be webhook-only
-- (set from real account.updated events). Now select+insert only; no
-- legitimate app code path ever needs the regular client to UPDATE this
-- table (only lib/actions/stripe-connect.ts's initial insert, and the
-- webhook's admin-client updates).

drop policy "stripe_accounts_all_own" on stripe_accounts;
create policy "stripe_accounts_select_own" on stripe_accounts
  for select using (profile_id = auth.uid());
create policy "stripe_accounts_insert_own" on stripe_accounts
  for insert with check (profile_id = auth.uid());

-- ============ landlord_withdrawals ============
-- Previously `for all`: a landlord could UPDATE/DELETE their own
-- succeeded withdrawal rows -- since getAvailableBalanceCents() subtracts
-- succeeded withdrawals from available balance, deleting one directly
-- re-inflates that balance for a real double-withdraw, even though the
-- first withdrawal's money already left via a real Stripe Transfer.
-- Select+insert only now, matching rent_payments/vendor_payouts.

drop policy "landlord_withdrawals_all_own" on landlord_withdrawals;
create policy "landlord_withdrawals_select_own" on landlord_withdrawals
  for select using (landlord_id = auth.uid());
create policy "landlord_withdrawals_insert_own" on landlord_withdrawals
  for insert with check (landlord_id = auth.uid());

-- ============ payment_requests ============
-- Previously: payer_id/payee_id/quote_id on an inserted row were never
-- checked against the referenced maintenance_request's real tenant_id/
-- landlord_id/assigned_vendor_id/accepted quote -- a landlord or vendor
-- could redirect the eventual payout to an arbitrary profile, or bill an
-- unrelated third party, via a direct insert bypassing
-- lib/actions/payment-requests.ts (which does compute these correctly,
-- but that's app-layer discipline, not an RLS guarantee). Also, the
-- cancel policy's WITH CHECK didn't restrict the new status value (only
-- USING restricted which rows could be touched), so a requester could set
-- status to 'paid' directly. And there was no landlord-visibility policy
-- at all for the vendor-bills-tenant case, so the landlord had no ongoing
-- query access to it -- only the one-time chat notification.

drop policy "payment_requests_insert" on payment_requests;
create policy "payment_requests_insert" on payment_requests
  for insert with check (
    requested_by = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from maintenance_requests mr
      where mr.id = payment_requests.maintenance_request_id
        and (mr.landlord_id = auth.uid() or mr.assigned_vendor_id = auth.uid())
        and payment_requests.payee_id = mr.assigned_vendor_id
        and payment_requests.payer_id in (mr.tenant_id, mr.landlord_id)
    )
    and (
      payment_requests.quote_id is null
      or exists (
        select 1 from quotes q
        where q.id = payment_requests.quote_id
          and q.maintenance_request_id = payment_requests.maintenance_request_id
      )
    )
  );

drop policy "payment_requests_update_requester_cancel" on payment_requests;
create policy "payment_requests_update_requester_cancel" on payment_requests
  for update using (requested_by = auth.uid() and status = 'pending')
  with check (requested_by = auth.uid() and status = 'cancelled');

create policy "payment_requests_select_landlord" on payment_requests
  for select using (
    exists (
      select 1 from maintenance_requests mr
      where mr.id = payment_requests.maintenance_request_id and mr.landlord_id = auth.uid()
    )
  );
