-- Rent payments need a notion of "which month this covers" so the app can
-- close out the current period once paid (and refuse to double-charge for
-- the same month) rather than just tracking arbitrary payment attempts.

alter table rent_payments add column period date not null default date_trunc('month', now());

-- One succeeded payment per lease per period -- a partial unique index
-- (rather than a plain unique constraint) so failed/pending attempts don't
-- collide with each other or block a retry.
create unique index rent_payments_lease_period_succeeded
  on rent_payments (lease_id, period)
  where status = 'succeeded';
