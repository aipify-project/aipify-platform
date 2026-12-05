-- CANDIDATE ONLY — Production qbcqoixhrvhnuwphefvw
-- DO NOT APPLY without owner token:
--   YES_FINANCE_CENTER_SYNTHETIC_SETTLEMENT_ALERT_CLEANUP_V1_20261205
-- Stripe=NO · Email=NO · Refunds=NO · Capacity=NO
-- Reversible archival (move to archive tables). No hard-delete of history.
-- Does NOT touch payment_events, invoices, sales_partner_paid_license_activations,
-- customers, subscriptions, entitlements, or agreements.

begin;

create table if not exists public.payment_operations_settlements_archive (
  id uuid primary key,
  provider_key text not null,
  settlement_date date not null,
  amount numeric(14, 2) not null,
  currency text not null,
  status text not null,
  estimated_payout_date date,
  reference text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  archived_at timestamptz not null default now(),
  archive_batch_key text not null,
  archive_reason text not null
);

create table if not exists public.payment_operations_alerts_archive (
  id uuid primary key,
  provider_key text,
  severity text not null,
  alert_type text not null,
  title text not null,
  summary text not null,
  resolved boolean not null,
  created_at timestamptz not null,
  archived_at timestamptz not null default now(),
  archive_batch_key text not null,
  archive_reason text not null
);

revoke all on public.payment_operations_settlements_archive from public, anon, authenticated;
revoke all on public.payment_operations_alerts_archive from public, anon, authenticated;

do $$
declare
  v_batch constant text := 'finance_center_synthetic_settlement_alert_cleanup_v1_20261205';
  v_reason constant text := 'Phase265 bootstrap seed — exclude from operative Finance Center KPIs';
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
  v_settlement_count int;
  v_alert_count int;
  v_pe_499 int;
  v_spa int;
  v_inv int;
  v_moved_s int;
  v_moved_a int;
begin
  -- Preservation guards (abort entire transaction if genuine history missing)
  select count(*) into v_pe_499
  from public.payment_events
  where provider = 'stripe'
    and provider_event_id like 'evt_1UhA4zJY%'
    and event_type = 'payment_succeeded';

  if v_pe_499 < 1 then
    raise exception 'ABORT: preserve guard failed — LIVE Stripe 499 NOK payment_succeeded (evt_1UhA4zJY%%) missing';
  end if;

  select count(*) into v_spa
  from public.sales_partner_paid_license_activations
  where payment_ref like 'evt_1UhA4zJY%'
    and license_level_key = 'starter';

  if v_spa < 1 then
    raise exception 'ABORT: preserve guard failed — SPA starter activation for evt_1UhA4zJY%% missing';
  end if;

  select count(*) into v_inv
  from public.invoices
  where invoice_number = 'AIP-INV-000001'
    and amount = 299.00
    and upper(currency) = 'EUR'
    and status = 'paid';

  if v_inv < 1 then
    raise exception 'ABORT: preserve guard failed — invoice AIP-INV-000001 EUR 299.00 paid missing';
  end if;

  select count(*) into v_settlement_count
  from public.payment_operations_settlements
  where id = any (v_settlement_ids);

  if v_settlement_count <> 6 then
    raise exception 'ABORT: expected 6 synthetic settlements by PK, found %', v_settlement_count;
  end if;

  select count(*) into v_alert_count
  from public.payment_operations_alerts
  where id = any (v_alert_ids);

  if v_alert_count <> 4 then
    raise exception 'ABORT: expected 4 synthetic alerts by PK, found %', v_alert_count;
  end if;

  -- Idempotency: refuse if already archived under this batch
  if exists (
    select 1 from public.payment_operations_settlements_archive where archive_batch_key = v_batch
  ) or exists (
    select 1 from public.payment_operations_alerts_archive where archive_batch_key = v_batch
  ) then
    raise exception 'ABORT: archive batch % already present — restore or use new batch', v_batch;
  end if;

  insert into public.payment_operations_settlements_archive (
    id, provider_key, settlement_date, amount, currency, status,
    estimated_payout_date, reference, created_at, updated_at,
    archived_at, archive_batch_key, archive_reason
  )
  select
    s.id, s.provider_key, s.settlement_date, s.amount, s.currency, s.status,
    s.estimated_payout_date, s.reference, s.created_at, s.updated_at,
    now(), v_batch, v_reason
  from public.payment_operations_settlements s
  where s.id = any (v_settlement_ids);

  get diagnostics v_moved_s = row_count;
  if v_moved_s <> 6 then
    raise exception 'ABORT: settlement archive insert expected 6, got %', v_moved_s;
  end if;

  delete from public.payment_operations_settlements
  where id = any (v_settlement_ids);

  insert into public.payment_operations_alerts_archive (
    id, provider_key, severity, alert_type, title, summary, resolved, created_at,
    archived_at, archive_batch_key, archive_reason
  )
  select
    a.id, a.provider_key, a.severity, a.alert_type, a.title, a.summary, a.resolved, a.created_at,
    now(), v_batch, v_reason
  from public.payment_operations_alerts a
  where a.id = any (v_alert_ids);

  get diagnostics v_moved_a = row_count;
  if v_moved_a <> 4 then
    raise exception 'ABORT: alert archive insert expected 4, got %', v_moved_a;
  end if;

  delete from public.payment_operations_alerts
  where id = any (v_alert_ids);

  insert into public.payment_operations_audit_logs (
    provider_key, action, summary, before_value, after_value
  ) values (
    null,
    'synthetic_seed_archived',
    'Archived Phase265 synthetic settlements/alerts from operative Finance KPIs',
    jsonb_build_object(
      'settlement_ids', to_jsonb(v_settlement_ids),
      'alert_ids', to_jsonb(v_alert_ids),
      'settlements_before', 6,
      'alerts_before', 4
    ),
    jsonb_build_object(
      'archive_batch_key', v_batch,
      'settlements_archived', 6,
      'alerts_archived', 4,
      'operative_settlements_after', (select count(*)::int from public.payment_operations_settlements),
      'operative_alerts_after', (select count(*)::int from public.payment_operations_alerts)
    )
  );

  -- Postflight preservation (still present)
  select count(*) into v_pe_499
  from public.payment_events
  where provider = 'stripe'
    and provider_event_id like 'evt_1UhA4zJY%'
    and event_type = 'payment_succeeded';
  if v_pe_499 < 1 then
    raise exception 'ABORT postflight: Stripe 499 event missing after archive';
  end if;

  select count(*) into v_spa
  from public.sales_partner_paid_license_activations
  where payment_ref like 'evt_1UhA4zJY%'
    and license_level_key = 'starter';
  if v_spa < 1 then
    raise exception 'ABORT postflight: SPA activation missing after archive';
  end if;

  select count(*) into v_inv
  from public.invoices
  where invoice_number = 'AIP-INV-000001'
    and amount = 299.00
    and upper(currency) = 'EUR'
    and status = 'paid';
  if v_inv < 1 then
    raise exception 'ABORT postflight: EUR299 invoice missing after archive';
  end if;

  if exists (select 1 from public.payment_operations_settlements where id = any (v_settlement_ids)) then
    raise exception 'ABORT postflight: synthetic settlements still operative';
  end if;

  if exists (select 1 from public.payment_operations_alerts where id = any (v_alert_ids)) then
    raise exception 'ABORT postflight: synthetic alerts still operative';
  end if;
end;
$$;

commit;
