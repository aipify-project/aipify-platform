-- ROLLBACK / RECOVERY — admin_provision_commercial_entitlement_v25_secure_design_failclosed_v2
-- Environment: Production Core qbcqoixhrvhnuwphefvw
-- DO NOT APPLY without owner YES naming this rollback file.
--
-- Nondestructive recovery posture:
--   Does NOT delete admin_commercial_product_entitlements rows.
--   Does NOT revoke tenant_modules licenses automatically.
--   Drops ONLY the secure writer/dispatcher functions if a prior body must be restored
--   from a separately retained forward candidate (v25 original).
--
-- Prefer re-applying the last known-good function bodies from
-- docs/platform/sql-candidates/admin_provision_commercial_entitlement_v25.sql
-- rather than DROP without replacement.

-- Example recovery steps (manual, owner-gated):
-- 1) Re-apply admin_provision_commercial_entitlement_v25.sql function bodies
-- 2) Verify: select to_regprocedure('public.admin_provision_commercial_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)');
-- 3) Confirm zero unintended tenant_modules status changes

select 1 as rollback_prepared_only;
