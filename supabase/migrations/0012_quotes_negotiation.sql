-- Adds the "whose offer is currently on the table" column so a single
-- evolving quotes row can represent a negotiation: vendor submits
-- (proposed_by='vendor', status='pending'), landlord counters
-- (proposed_by='landlord', status='countered', amount updated), vendor
-- accepts/counters/withdraws, etc. Full back-and-forth discussion happens
-- in chat once the vendor joins the thread on acceptance -- this table only
-- tracks the current state of the offer, not a full history.

create type quote_party as enum ('landlord', 'vendor');

alter table quotes add column proposed_by quote_party not null default 'vendor';

-- Landlord accept/reject/counter, and vendor counter/withdraw, both need to
-- UPDATE a quote row. The existing quotes_update policy already allows
-- this (vendor_id = auth.uid() OR landlord of the request); no RLS change
-- needed here.
