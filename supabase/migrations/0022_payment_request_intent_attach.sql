-- Found while re-verifying payment flows after 0021: createPaymentRequestIntent
-- attaches a Stripe PaymentIntent id to the row as the PAYER, but the only
-- UPDATE policy on payment_requests (payment_requests_update_requester_cancel,
-- present since 0020) is scoped to the REQUESTER -- and payer/requester are
-- never the same person for this feature (a landlord or vendor requests,
-- the tenant or landlord pays). RLS silently filtered that UPDATE to zero
-- rows with no error, so the payer's card still got charged via Stripe, but
-- stripe_payment_intent_id never actually persisted -- meaning the webhook
-- can never find the row afterward to mark it paid, auto-pay the vendor, or
-- close the maintenance ticket. Predates 0021; not something it introduced.
--
-- Fixed via a narrow SECURITY DEFINER function rather than a broader payer
-- UPDATE policy, so the payer can only ever touch this one column on their
-- own still-pending row -- not amount_cents/payee_id/quote_id, which
-- settlePaymentRequest() later trusts to decide how much to transfer to
-- the vendor.

create or replace function attach_payment_request_intent(p_payment_request_id uuid, p_intent_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update payment_requests
  set stripe_payment_intent_id = p_intent_id
  where id = p_payment_request_id
    and payer_id = auth.uid()
    and status = 'pending';
end;
$$;

grant execute on function attach_payment_request_intent(uuid, text) to authenticated;
