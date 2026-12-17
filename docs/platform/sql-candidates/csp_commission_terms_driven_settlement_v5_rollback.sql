-- EXECUTABLE nondestructive rollback — only with exact owner YES
-- Token: YES_PRODUCTION_ROLLBACK_CSP_COMMISSION_TERMS_DRIVEN_SETTLEMENT_V5
-- Environment: Production Core qbcqoixhrvhnuwphefvw (or Staging auedugihkduoaikfusqe)
--
-- Restores settlement apply behaviour to V4 percent-activated engine by
-- re-applying the known-good activate candidate (executable):
--   docs/platform/sql-candidates/csp_percent_commission_settlement_activate_v4.sql
--   SHA256: 3d54f717e5f6a0be33a11ba25a825969debab6618eb28a1eee7887f0c56789e3
--
-- NEVER:
--   - restore authenticated EXECUTE on _admin_commercial_reconcile_expired_active_entitlements
--   - restore insecure / fail-open admin_delete_csp_sales_product_if_safe
--   - drop snapshot_* / earning_trigger columns (history retained)
--   - delete ledger, settlements, rate versions, or qualified_sales rows
--
-- Leaves additive V5 columns (earning_trigger, snapshot_earning_trigger,
-- snapshot_recurring) in place so historical snapshots remain intact.
-- After restore, new variant upserts that require p_earning_trigger will
-- again follow V4 signatures until a forward V5 re-apply.

begin;

-- Honesty marker only — actual function bodies come from re-executing
-- csp_percent_commission_settlement_activate_v4.sql under the rollback YES.
comment on function public.csp_apply_paid_period_event(jsonb) is
  'ROLLBACK V5→V4 pending: re-apply csp_percent_commission_settlement_activate_v4.sql (SHA256 3d54f717e5f6a0be33a11ba25a825969debab6618eb28a1eee7887f0c56789e3). Additive terms columns retained. Never restore insecure delete or authenticated reconcile EXECUTE.';

select jsonb_build_object(
  'status', 'ROLLBACK_EXECUTABLE_VIA_REAPPLY_V4',
  'reapply_file', 'docs/platform/sql-candidates/csp_percent_commission_settlement_activate_v4.sql',
  'reapply_sha256', '3d54f717e5f6a0be33a11ba25a825969debab6618eb28a1eee7887f0c56789e3',
  'forbidden', jsonb_build_array(
    'restore_authenticated_reconcile_execute',
    'restore_insecure_product_delete',
    'drop_additive_terms_columns',
    'delete_ledger_or_settlement_history'
  )
) as rollback_plan;

commit;
