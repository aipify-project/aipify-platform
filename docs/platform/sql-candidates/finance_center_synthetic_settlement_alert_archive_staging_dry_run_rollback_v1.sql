-- STAGING DRY-RUN ROLLBACK — Staging auedugihkduoaikfusqe
-- Restores reference-matched Phase265 seed rows from staging dry-run archive batch.
-- Batch: finance_center_synthetic_settlement_alert_cleanup_staging_dry_run_v1_20261205

begin;

do $$
declare
  v_batch constant text := 'finance_center_synthetic_settlement_alert_cleanup_staging_dry_run_v1_20261205';
  v_arch_s int;
  v_arch_a int;
begin
  if to_regclass('public.payment_operations_settlements_archive') is null then
    raise notice 'STAGING_DRY_RUN_ROLLBACK_SKIP: archive tables absent';
    return;
  end if;

  select count(*) into v_arch_s
  from public.payment_operations_settlements_archive
  where archive_batch_key = v_batch;

  select count(*) into v_arch_a
  from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch;

  if v_arch_s = 0 and v_arch_a = 0 then
    raise notice 'STAGING_DRY_RUN_ROLLBACK_SKIP: no archived rows for batch';
    return;
  end if;

  if v_arch_s <> 6 or v_arch_a <> 4 then
    raise exception 'ABORT: staging dry-run archive incomplete (s=%, a=%)', v_arch_s, v_arch_a;
  end if;

  insert into public.payment_operations_settlements (
    id, provider_key, settlement_date, amount, currency, status,
    estimated_payout_date, reference, created_at, updated_at
  )
  select
    id, provider_key, settlement_date, amount, currency, status,
    estimated_payout_date, reference, created_at, updated_at
  from public.payment_operations_settlements_archive
  where archive_batch_key = v_batch
  on conflict (id) do nothing;

  delete from public.payment_operations_settlements_archive
  where archive_batch_key = v_batch;

  insert into public.payment_operations_alerts (
    id, provider_key, severity, alert_type, title, summary, resolved, created_at
  )
  select
    id, provider_key, severity, alert_type, title, summary, resolved, created_at
  from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch
  on conflict (id) do nothing;

  delete from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch;
end;
$$;

commit;
