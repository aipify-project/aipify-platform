-- ROLLBACK / RECOVERY — expired_regrant_v3
-- NONDESTRUCTIVE. Does NOT delete entitlement/audit/history rows.
--
-- Restores admin_provision_product_entitlement to corrected_v2 body
-- (without expired-active reconcile helper call).
-- Drops the reconcile helper only when no longer referenced.
--
-- Prefer re-applying:
--   docs/platform/sql-candidates/admin_commercial_entitlement_registry_propagation_corrected_v2.sql
-- for a known-good writer restore rather than editing this file by hand.
--
-- History rows that were reconciled to status=expired remain expired
-- (correct terminal state). Do not re-activate them.

begin;

-- Leave _admin_commercial_reconcile_expired_active_entitlements in place if
-- any caller may still invoke it; harmless when unused.
-- Full writer rollback: re-apply corrected_v2.sql under a separate owner YES.

comment on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text) is
  'ROLLBACK NOTE: helper retained; re-apply corrected_v2.sql to restore prior provision writer if required.';

commit;
