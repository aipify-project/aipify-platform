-- EXECUTABLE nondestructive rollback — only with exact owner YES
-- Token: YES_PRODUCTION_ROLLBACK_CSP_COMMISSION_RECURRING_PERIOD_SETTLEMENT_V5_1
--
-- Restores apply/upsert behaviour to V5 terms-driven engine by re-applying:
--   docs/platform/sql-candidates/csp_commission_terms_driven_settlement_v5.sql
--   SHA256: d48e706963a1da88db1158ca2ac21587e576cd7f04220487f3d77a2665589ab1
--
-- NEVER:
--   - change existing non-null snapshot_earning_trigger values
--   - restore insecure product delete
--   - re-grant authenticated EXECUTE on reconcile helper
--   - delete ledger / settlement / rate history
-- Leaves additive recurring_start/max columns in place (nullable unused).

begin;

comment on function public.csp_apply_paid_period_event(jsonb) is
  'ROLLBACK V5.1→V5 pending: re-apply csp_commission_terms_driven_settlement_v5.sql. Additive recurring term columns retained. Never rewrite historical snapshot triggers.';

select jsonb_build_object(
  'status', 'ROLLBACK_EXECUTABLE_VIA_REAPPLY_V5',
  'reapply_file', 'docs/platform/sql-candidates/csp_commission_terms_driven_settlement_v5.sql',
  'reapply_sha256', 'd48e706963a1da88db1158ca2ac21587e576cd7f04220487f3d77a2665589ab1',
  'forbidden', jsonb_build_array(
    'rewrite_snapshot_earning_trigger',
    'restore_insecure_product_delete',
    'restore_authenticated_reconcile_execute',
    'delete_ledger_or_settlement_history'
  )
) as rollback_plan;

commit;
