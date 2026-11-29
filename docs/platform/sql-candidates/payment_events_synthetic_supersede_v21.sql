-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_AGENT1_V21_SUPERSEDE_SYNTHETIC_PAYMENT_EVENT
-- Environment: Production Core qbcqoixhrvhnuwphefvw
--
-- PURPOSE
-- Soft-supersede historical synthetic payment_events row created by direct fulfill
-- (provider_event_id UUID fallback) without deletion or source relabel of Lifetime.
-- Real Stripe evt_ row remains the canonical economic receipt for NOK 499.
--
-- TARGET ROW (exact)
--   id = 3400bc48-bc97-4ce3-9740-f32a6ae3eab7
--   provider_event_id = 71e683ce-e794-490b-baf4-0d8e9fcc83f9
--   event_type = subscription_created
--   status = received
-- Canonical real row (DO NOT MUTATE):
--   id = 3e9eeb1b-4423-4380-8993-690d96ee4515
--   provider_event_id = evt_1UhA4zJYPkrdM68VOOjFcV3j
--   event_type = payment_succeeded
-- Lifetime AIP-INV-000001 / bf8a5bcc… MUST remain untouched.
--
-- PREFLIGHT (read-only — halt if counts drift)
--   select count(*) from public.payment_events
--   where id = '3400bc48-bc97-4ce3-9740-f32a6ae3eab7'
--     and provider_event_id = '71e683ce-e794-490b-baf4-0d8e9fcc83f9';
--   -- expect 1
--   select count(*) from public.payment_events
--   where provider_event_id = 'evt_1UhA4zJYPkrdM68VOOjFcV3j';
--   -- expect 1
--
-- APPLY (audit-preserving — status only; no delete)
update public.payment_events
set status = 'superseded_by_canonical_evt'
where id = '3400bc48-bc97-4ce3-9740-f32a6ae3eab7'
  and provider_event_id = '71e683ce-e794-490b-baf4-0d8e9fcc83f9'
  and status = 'received';

-- POSTFLIGHT
--   select id, provider_event_id, event_type, status from public.payment_events
--   where id in (
--     '3400bc48-bc97-4ce3-9740-f32a6ae3eab7',
--     '3e9eeb1b-4423-4380-8993-690d96ee4515'
--   );
-- Dashboard / revenue consumers MUST exclude status = superseded_by_canonical_evt
-- from settled-sale aggregates (code change accompanies this YES when applied).
--
-- ROLLBACK
--   update public.payment_events set status = 'received'
--   where id = '3400bc48-bc97-4ce3-9740-f32a6ae3eab7'
--     and provider_event_id = '71e683ce-e794-490b-baf4-0d8e9fcc83f9'
--     and status = 'superseded_by_canonical_evt';

select 'PREPARED_ONLY_payment_events_synthetic_supersede_v21' as candidate_status;
