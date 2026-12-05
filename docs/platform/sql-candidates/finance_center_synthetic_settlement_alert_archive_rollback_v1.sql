-- ROLLBACK / RESTORE CANDIDATE ONLY — Production qbcqoixhrvhnuwphefvw
-- Restores archived Phase265 synthetic settlements + alerts to operative tables.
-- Batch: finance_center_synthetic_settlement_alert_cleanup_v1_20261205
-- DO NOT APPLY without separate owner YES for rollback.
-- Does NOT modify payment_events, invoices, SPA activations, agreements, or entitlements.

begin;

do $$
declare
  v_batch constant text := 'finance_center_synthetic_settlement_alert_cleanup_v1_20261205';
  v_settlement_ids uuid[] := array[
    '211e5011-c0a7-48b3-88ca-86f8c90fca2f'::uuid,
    '54fff35a-b90f-4bf9-9b4b-890bb2c26437'::uuid,
    '55c2c960-088a-4115-b511-28a7746c956d'::uuid,
    '9d6aefe9-0ac9-4ac7-a7ac-07217c783675'::uuid,
    '90ace4f6-60b7-44e9-934c-76ad23f7d1e4'::uuid,
    'a60686f2-9be4-4386-8cb8-b6accf417ffb'::uuid
  ];
  v_alert_ids uuid[] := array[
    '7676b9b8-25bb-48a9-a7eb-2cf462c1a9ed'::uuid,
    'cd2775fa-bbf2-4ce9-8542-2123934e4ea9'::uuid,
    'e0d1dc40-dae4-4022-917c-bb82c754d93d'::uuid,
    'f6e3707f-f0ca-414d-bae3-f3aecdb0cb48'::uuid
  ];
  v_arch_s int;
  v_arch_a int;
  v_restored_s int;
  v_restored_a int;
begin
  if to_regclass('public.payment_operations_settlements_archive') is null
     or to_regclass('public.payment_operations_alerts_archive') is null then
    raise exception 'ABORT: archive tables missing — nothing to restore';
  end if;

  select count(*) into v_arch_s
  from public.payment_operations_settlements_archive
  where archive_batch_key = v_batch
    and id = any (v_settlement_ids);

  select count(*) into v_arch_a
  from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch
    and id = any (v_alert_ids);

  if v_arch_s <> 6 or v_arch_a <> 4 then
    raise exception 'ABORT: archive batch incomplete (settlements=%, alerts=%)', v_arch_s, v_arch_a;
  end if;

  if exists (
    select 1 from public.payment_operations_settlements where id = any (v_settlement_ids)
  ) then
    raise exception 'ABORT: operative settlements already contain target PKs — refuse duplicate restore';
  end if;

  if exists (
    select 1 from public.payment_operations_alerts where id = any (v_alert_ids)
  ) then
    raise exception 'ABORT: operative alerts already contain target PKs — refuse duplicate restore';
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
    and id = any (v_settlement_ids);

  get diagnostics v_restored_s = row_count;
  if v_restored_s <> 6 then
    raise exception 'ABORT: restored settlements expected 6, got %', v_restored_s;
  end if;

  delete from public.payment_operations_settlements_archive
  where archive_batch_key = v_batch
    and id = any (v_settlement_ids);

  insert into public.payment_operations_alerts (
    id, provider_key, severity, alert_type, title, summary, resolved, created_at
  )
  select
    id, provider_key, severity, alert_type, title, summary, resolved, created_at
  from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch
    and id = any (v_alert_ids);

  get diagnostics v_restored_a = row_count;
  if v_restored_a <> 4 then
    raise exception 'ABORT: restored alerts expected 4, got %', v_restored_a;
  end if;

  delete from public.payment_operations_alerts_archive
  where archive_batch_key = v_batch
    and id = any (v_alert_ids);

  insert into public.payment_operations_audit_logs (
    provider_key, action, summary, before_value, after_value
  ) values (
    null,
    'synthetic_seed_restored',
    'Restored Phase265 synthetic settlements/alerts to operative tables',
    jsonb_build_object('archive_batch_key', v_batch, 'settlements', 6, 'alerts', 4),
    jsonb_build_object(
      'operative_settlements', (select count(*)::int from public.payment_operations_settlements),
      'operative_alerts', (select count(*)::int from public.payment_operations_alerts)
    )
  );
end;
$$;

commit;
