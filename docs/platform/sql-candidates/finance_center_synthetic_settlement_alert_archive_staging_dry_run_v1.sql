-- STAGING DRY-RUN CANDIDATE ONLY — Staging auedugihkduoaikfusqe
-- Archives Phase265 seed settlements/alerts by REFERENCE fingerprint (UUIDs differ per env).
-- DO NOT APPLY without Staging dry-run YES after Production pack is sealed.
-- PRODUCTION_SQL_APPLY remains NO until separate Production YES.
-- Stripe=NO · Email=NO · Refunds=NO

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
  v_batch constant text := 'finance_center_synthetic_settlement_alert_cleanup_staging_dry_run_v1_20261205';
  v_reason constant text := 'Staging dry-run — Phase265 bootstrap seed archive by reference';
  v_refs text[] := array[
    'STRIPE-SETTLE-TODAY',
    'KLARNA-SETTLE-TODAY',
    'VIPPS-SETTLE-TODAY',
    'DNB-SETTLE-TODAY',
    'STRIPE-SETTLE-YDAY',
    'KLARNA-SETTLE-FAILED'
  ];
  v_alert_types text[] := array[
    'settlement_delay',
    'provider_status',
    'webhook_health',
    'enterprise_channel'
  ];
  v_s int;
  v_a int;
begin
  if exists (
    select 1 from public.payment_operations_settlements_archive where archive_batch_key = v_batch
  ) or exists (
    select 1 from public.payment_operations_alerts_archive where archive_batch_key = v_batch
  ) then
    raise exception 'ABORT: staging dry-run batch already present';
  end if;

  select count(*) into v_s
  from public.payment_operations_settlements
  where reference = any (v_refs);

  if v_s = 0 then
    raise notice 'STAGING_DRY_RUN_SKIP: no matching synthetic settlements by reference — Staging may never have been seeded';
    return;
  end if;

  if v_s <> 6 then
    raise exception 'ABORT: staging expected 0 or 6 synthetic settlements by reference, found %', v_s;
  end if;

  select count(*) into v_a
  from public.payment_operations_alerts
  where alert_type = any (v_alert_types)
    and title in (
      'Klarna settlement delay',
      'Stripe operational',
      'Vipps webhooks receiving',
      'DNB Invoice channel active'
    );

  if v_a <> 4 then
    raise exception 'ABORT: staging expected 4 synthetic alerts by title/type, found %', v_a;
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
  where s.reference = any (v_refs);

  delete from public.payment_operations_settlements
  where reference = any (v_refs);

  insert into public.payment_operations_alerts_archive (
    id, provider_key, severity, alert_type, title, summary, resolved, created_at,
    archived_at, archive_batch_key, archive_reason
  )
  select
    a.id, a.provider_key, a.severity, a.alert_type, a.title, a.summary, a.resolved, a.created_at,
    now(), v_batch, v_reason
  from public.payment_operations_alerts a
  where a.title in (
    'Klarna settlement delay',
    'Stripe operational',
    'Vipps webhooks receiving',
    'DNB Invoice channel active'
  );

  delete from public.payment_operations_alerts
  where title in (
    'Klarna settlement delay',
    'Stripe operational',
    'Vipps webhooks receiving',
    'DNB Invoice channel active'
  );

  insert into public.payment_operations_audit_logs (
    provider_key, action, summary, before_value, after_value
  ) values (
    null,
    'synthetic_seed_archived_staging_dry_run',
    'Staging dry-run archived Phase265 synthetic settlements/alerts',
    jsonb_build_object('settlements_before', 6, 'alerts_before', 4),
    jsonb_build_object(
      'archive_batch_key', v_batch,
      'operative_settlements_after', (select count(*)::int from public.payment_operations_settlements),
      'operative_alerts_after', (select count(*)::int from public.payment_operations_alerts)
    )
  );
end;
$$;

commit;
