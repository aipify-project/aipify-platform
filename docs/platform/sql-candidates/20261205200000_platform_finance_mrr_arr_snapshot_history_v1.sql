-- PLATFORM FINANCE — MRR/ARR immutable snapshot history V1 (SEALED CANDIDATE)
-- Date: 2026-12-05
-- Feature owner: PLATFORM ADMIN
-- SQL_APPLY=NO until exact separate owner YES (not invoice-register YES)
-- Token when later authorized (placeholder name; exact token in YES pack):
--   YES_PRODUCTION_PLATFORM_FINANCE_MRR_ARR_SNAPSHOT_HISTORY_V1_20261205
-- Target when authorized: Production qbcqoixhrvhnuwphefvw (Staging first if required)
--
-- Intent (additive only):
--   Persist verified recurring MRR/ARR snapshots so get_platform_finance_metric_series
--   can return state=value for metric mrr|arr without inventing historical revenue.
--
-- Rules:
--   - No invented historical recurring revenue
--   - Empty verified recurring set may snapshot as 0 / empty currency map
--   - Lifetime / SPA one-time / placeholders never enter MRR snapshots
--   - STRIPE_WRITES=NO · DELETE=NO · AUTOMATIC_ROLLBACK=NO
--
-- THIS CANDIDATE IS NOT AUTHORIZED BY THE INVOICE REGISTER CORRECTION YES.
-- Do not execute under YES_PRODUCTION_PLATFORM_FINANCE_INVOICE_REGISTER_CORRECTION_*.

begin;

-- Stub structure only — full DDL lands with the separate YES pack execution plan.
-- Intentionally no CREATE until owner YES to avoid accidental apply of incomplete history.

do $$
begin
  raise exception
    'REFUSE: MRR/ARR snapshot history SQL is sealed for separate YES only. Not part of invoice register correction.';
end;
$$;

commit;
