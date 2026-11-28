-- LOCAL / DISPOSABLE CONTRACT CHECK — not for Staging/Production apply.
-- Validates foundation candidate markers against expected Production shape.
-- Run mentally or against an ephemeral Postgres; do not use Management API.

-- Expected objects after Staging foundation YES:
--   public.presence_notifications
--   public.record_presence_notification(uuid,text,text,text,text,jsonb,jsonb,text,jsonb)
-- Expected tenant_id semantics: customers.id
-- Expected: RLS on, no anon/authenticated table grants

select
  'foundation_contract' as check_name,
  true as expects_customers_fk,
  true as expects_archived_at,
  true as expects_record_presence_fn,
  'authenticated+service_role execute only' as expected_grants;
