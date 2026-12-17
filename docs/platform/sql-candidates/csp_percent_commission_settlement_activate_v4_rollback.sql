-- ROLLBACK candidate — Staging/Production only with exact owner YES
-- Token: ROLLBACK_CSP_PERCENT_COMMISSION_SETTLEMENT_ACTIVATE_V4
-- Nondestructive preference: restore prior apply_paid_period_event body from
-- csp_public_attribution_capture_v6.sql; leave additive snapshot columns in place
-- (nullable; historical percent rows retain evidence).
--
-- Do NOT drop snapshot_* columns if any qualified_sales rows reference them.
-- Do NOT delete ledger/settlement/history rows.

-- Restore settlement_activated=false honesty marker on get_effective helper
-- by re-applying the prior get_effective_csp_variant_commission from
-- csp_variant_commission_rate_versions_v1.sql when rolling back activation.

select 'ROLLBACK_PREPARED_ONLY' as status,
  'Re-apply csp_public_attribution_capture_v6 csp_apply_paid_period_event body to deactivate percent settlement path. Keep additive columns.' as instruction;
