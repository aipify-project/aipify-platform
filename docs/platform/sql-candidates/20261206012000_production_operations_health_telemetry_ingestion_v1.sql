-- Production YES candidate ONLY — do not apply without exact owner YES token
-- YES_PRODUCTION_OPERATIONS_HEALTH_TELEMETRY_INGESTION_V1
-- Environment: Production (qbcqoixhrvhnuwphefvw)
-- Purpose: additive Core capacity for real telemetry ingestion (uptime samples,
-- service observations, deployment event dedupe). Does NOT enable schedules,
-- webhooks, secrets, or ingestion_activation. No synthetic rows. No pilot changes.
-- Prerequisite: fail-closed Platform Health RPC ensure already LIVE.

-- ---------------------------------------------------------------------------
-- 1. Settings gate (default OFF — SQL apply ≠ ingestion)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_health_telemetry_settings (
  id smallint primary key default 1 check (id = 1),
  ingestion_enabled boolean not null default false,
  uptime_window_hours integer not null default 24 check (uptime_window_hours between 1 and 168),
  uptime_min_sample_coverage_pct numeric(5,2) not null default 50.00
    check (uptime_min_sample_coverage_pct between 0 and 100),
  service_observation_freshness_minutes integer not null default 60
    check (service_observation_freshness_minutes between 1 and 10080),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  notes text not null default 'ingestion_enabled remains false until a separate activation YES'
);

insert into public.platform_health_telemetry_settings (id)
values (1)
on conflict (id) do nothing;

alter table public.platform_health_telemetry_settings enable row level security;
revoke all on public.platform_health_telemetry_settings from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Uptime samples (measured only — empty ⇒ platform_uptime_pct null)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_health_uptime_samples (
  id uuid primary key default gen_random_uuid(),
  sampled_at timestamptz not null,
  window_start timestamptz not null,
  window_end timestamptz not null,
  available boolean not null,
  source text not null check (
    source in (
      'authenticated_health_check',
      'integration_provider_status',
      'manual_platform_admin',
      'scheduled_probe'
    )
  ),
  service_key text not null default 'platform',
  evidence jsonb not null default '{}'::jsonb,
  idempotency_key text not null,
  ingested_at timestamptz not null default now(),
  ingested_by uuid references auth.users (id) on delete set null,
  constraint platform_health_uptime_samples_window_chk check (window_end > window_start),
  constraint platform_health_uptime_samples_idem_uq unique (idempotency_key)
);

create index if not exists platform_health_uptime_samples_sampled_idx
  on public.platform_health_uptime_samples (sampled_at desc);

alter table public.platform_health_uptime_samples enable row level security;
revoke all on public.platform_health_uptime_samples from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Service observations (explicit measured status; empty ⇒ unknown)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_health_service_observations (
  id uuid primary key default gen_random_uuid(),
  service_key text not null,
  status text not null check (
    status in ('operational', 'degraded', 'maintenance', 'incident', 'unknown')
  ),
  observed_at timestamptz not null,
  source text not null check (
    source in (
      'authenticated_health_check',
      'integration_provider_status',
      'core_incident_table',
      'core_alert_table',
      'platform_updates',
      'platform_playbook_executions',
      'manual_platform_admin'
    )
  ),
  evidence jsonb not null default '{}'::jsonb,
  idempotency_key text not null,
  ingested_at timestamptz not null default now(),
  ingested_by uuid references auth.users (id) on delete set null,
  constraint platform_health_service_observations_idem_uq unique (idempotency_key)
);

create index if not exists platform_health_service_observations_latest_idx
  on public.platform_health_service_observations (service_key, observed_at desc);

alter table public.platform_health_service_observations enable row level security;
revoke all on public.platform_health_service_observations from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Deployment identity columns for authorized Vercel event dedupe
-- ---------------------------------------------------------------------------
alter table public.platform_health_deployments
  add column if not exists vercel_project_id text,
  add column if not exists vercel_deployment_id text,
  add column if not exists git_sha text,
  add column if not exists environment text,
  add column if not exists source text not null default 'manual';

create unique index if not exists platform_health_deployments_vercel_dedupe_idx
  on public.platform_health_deployments (vercel_project_id, vercel_deployment_id)
  where vercel_project_id is not null and vercel_deployment_id is not null;

-- ---------------------------------------------------------------------------
-- 5. Helpers
-- ---------------------------------------------------------------------------
create or replace function public._phoc_telemetry_require_ingest_allowed()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enabled boolean := false;
begin
  perform public._phoc256_require_platform_health_admin();
  select coalesce(s.ingestion_enabled, false)
  into v_enabled
  from public.platform_health_telemetry_settings s
  where s.id = 1;
  if not coalesce(v_enabled, false) then
    raise exception 'ingestion_not_enabled'
      using errcode = 'P0001',
            hint = 'SQL schema exists; ingestion_enabled=false until separate activation YES';
  end if;
end;
$$;

create or replace function public._phoc_telemetry_compute_uptime_pct()
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_window_hours integer := 24;
  v_min_coverage numeric := 50;
  v_from timestamptz;
  v_sample_count integer := 0;
  v_available_count integer := 0;
  v_expected integer := 0;
  v_coverage numeric;
begin
  select s.uptime_window_hours, s.uptime_min_sample_coverage_pct
  into v_window_hours, v_min_coverage
  from public.platform_health_telemetry_settings s
  where s.id = 1;

  v_from := now() - make_interval(hours => coalesce(v_window_hours, 24));
  -- Expected cadence: 1 sample / 5 minutes in window (coverage against that grid)
  v_expected := greatest(1, (coalesce(v_window_hours, 24) * 60) / 5);

  select count(*)::int,
         count(*) filter (where available)::int
  into v_sample_count, v_available_count
  from public.platform_health_uptime_samples u
  where u.sampled_at >= v_from;

  if v_sample_count = 0 then
    return null; -- unknown / not measured
  end if;

  v_coverage := (v_sample_count::numeric / v_expected::numeric) * 100.0;
  if v_coverage < coalesce(v_min_coverage, 50) then
    return null; -- gaps too large — do not claim measured uptime
  end if;

  -- Confirmed measured value including 0.00 when all samples unavailable
  return round((v_available_count::numeric / v_sample_count::numeric) * 100.0, 2);
end;
$$;

-- Prefer latest explicit observation; else fail-closed derive (unknown without evidence)
create or replace function public._phoc256_build_services()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_services jsonb := '[]'::jsonb;
  v_row jsonb;
  v_key text;
  v_status text;
  v_checked_at timestamptz;
  v_fresh_minutes integer := 60;
  v_obs_status text;
  v_obs_at timestamptz;
begin
  select coalesce(s.service_observation_freshness_minutes, 60)
  into v_fresh_minutes
  from public.platform_health_telemetry_settings s
  where s.id = 1;

  for v_row in select * from jsonb_array_elements(public._phoc256_service_catalog())
  loop
    v_key := v_row->>'key';
    v_checked_at := null;
    v_status := null;
    v_obs_status := null;
    v_obs_at := null;

    select o.status, o.observed_at
    into v_obs_status, v_obs_at
    from public.platform_health_service_observations o
    where o.service_key = v_key
    order by o.observed_at desc
    limit 1;

    if v_obs_at is not null then
      -- Fresh or stale: keep measured status + checked_at (UI marks stale by age)
      v_status := v_obs_status;
      v_checked_at := v_obs_at;
    end if;

    if v_status is null then
      v_status := public._phoc256_derive_service_status(v_key);
      v_checked_at := case when v_status = 'unknown' then null else now() end;
    end if;

    v_services := v_services || jsonb_build_array(
      jsonb_build_object(
        'key', v_key,
        'label', v_row->>'label',
        'status', v_status,
        'checked_at', v_checked_at
      )
    );
  end loop;
  return v_services;
end;
$$;

create or replace function public.get_platform_health_operations_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_active_orgs integer := 0;
  v_active_subscriptions integer := 0;
  v_open_incidents integer := 0;
  v_resolved_incidents_month integer := 0;
  v_critical_alerts integer := 0;
  v_uptime numeric := null;
  v_current_deployment jsonb;
  v_deployment_history jsonb := '[]'::jsonb;
  v_ingestion_enabled boolean := false;
  v_uptime_sample_count integer := 0;
begin
  perform public._phoc256_require_platform_health_admin();

  select coalesce(s.ingestion_enabled, false)
  into v_ingestion_enabled
  from public.platform_health_telemetry_settings s
  where s.id = 1;

  if to_regclass('public.companies') is not null then
    select count(*)::int
    into v_active_orgs
    from public.companies c
    where coalesce(c.is_platform, false) = false;
  end if;

  if to_regclass('public.subscriptions') is not null then
    select count(*)::int
    into v_active_subscriptions
    from public.subscriptions s
    where s.status in ('active', 'trialing');
  end if;

  -- Confirmed zero when table empty (registered incidents), distinct from unknown uptime
  select count(*)::int
  into v_open_incidents
  from public.platform_health_incidents
  where status <> 'resolved';

  select count(*)::int
  into v_resolved_incidents_month
  from public.platform_health_incidents
  where status = 'resolved'
    and coalesce(resolved_at, updated_at) >= date_trunc('month', now());

  select count(*)::int
  into v_critical_alerts
  from public.platform_health_alerts
  where resolution_status <> 'resolved'
    and severity = 'critical';

  select count(*)::int
  into v_uptime_sample_count
  from public.platform_health_uptime_samples;

  v_uptime := public._phoc_telemetry_compute_uptime_pct();

  select jsonb_build_object(
    'version', d.version,
    'previous_version', d.previous_version,
    'deployed_at', d.deployed_at,
    'initiator', d.initiator,
    'status', d.deployment_status,
    'git_sha', d.git_sha,
    'environment', d.environment,
    'vercel_deployment_id', d.vercel_deployment_id
  )
  into v_current_deployment
  from public.platform_health_deployments d
  where nullif(trim(d.version), '') is not null
    and d.deployed_at is not null
  order by d.deployed_at desc
  limit 1;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', d.id,
      'version', d.version,
      'previous_version', d.previous_version,
      'deployed_at', d.deployed_at,
      'initiator', d.initiator,
      'status', d.deployment_status,
      'git_sha', d.git_sha,
      'environment', d.environment
    )
    order by d.deployed_at desc
  ), '[]'::jsonb)
  into v_deployment_history
  from (
    select * from public.platform_health_deployments
    where nullif(trim(version), '') is not null
      and deployed_at is not null
    order by deployed_at desc
    limit 10
  ) d;

  return jsonb_build_object(
    'principle', 'Operational visibility for Aipify Group AS — monitor platform health before customer impact.',
    'services', public._phoc256_build_services(),
    'executive_summary', jsonb_build_object(
      'active_organizations', v_active_orgs,
      'active_subscriptions', v_active_subscriptions,
      'platform_uptime_pct', v_uptime,
      'open_incidents', v_open_incidents,
      'resolved_incidents_this_month', v_resolved_incidents_month,
      'critical_alerts', v_critical_alerts
    ),
    'telemetry', jsonb_build_object(
      'ingestion_enabled', coalesce(v_ingestion_enabled, false),
      'uptime_sample_count', v_uptime_sample_count,
      'uptime_availability', case
        when v_uptime is null and v_uptime_sample_count = 0 then 'not_measured'
        when v_uptime is null then 'insufficient_coverage'
        else 'measured'
      end
    ),
    'incidents', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'title', i.title,
          'summary', i.summary,
          'service_key', i.service_key,
          'severity', i.severity,
          'status', i.status,
          'created_at', i.created_at,
          'resolved_at', i.resolved_at,
          'notes', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', n.id,
                'note', n.note,
                'created_at', n.created_at
              )
              order by n.created_at desc
            )
            from public.platform_health_incident_notes n
            where n.incident_id = i.id
          ), '[]'::jsonb)
        )
        order by i.created_at desc
      )
      from public.platform_health_incidents i
      where i.status <> 'resolved'
      limit 20
    ), '[]'::jsonb),
    'resolved_incidents', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'title', i.title,
          'severity', i.severity,
          'status', i.status,
          'resolved_at', i.resolved_at
        )
        order by i.resolved_at desc nulls last
      )
      from public.platform_health_incidents i
      where i.status = 'resolved'
      limit 10
    ), '[]'::jsonb),
    'alerts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'title', a.title,
          'category', a.category,
          'severity', a.severity,
          'resolution_status', a.resolution_status,
          'summary', a.summary,
          'created_at', a.created_at,
          'resolved_at', a.resolved_at
        )
        order by a.created_at desc
      )
      from public.platform_health_alerts a
      limit 30
    ), '[]'::jsonb),
    'deployment', coalesce(v_current_deployment, '{}'::jsonb),
    'deployment_history', v_deployment_history,
    'audit_logs', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'action', l.action,
          'previous_state', l.previous_state,
          'new_state', l.new_state,
          'created_at', l.created_at
        )
        order by l.created_at desc
      )
      from public.platform_health_audit_logs l
      limit 40
    ), '[]'::jsonb),
    'can_manage', exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = auth.uid()
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Ingest RPCs (blocked while ingestion_enabled=false)
-- ---------------------------------------------------------------------------
create or replace function public.ingest_platform_health_uptime_sample(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_key text := coalesce(nullif(p_payload->>'idempotency_key', ''), '');
begin
  perform public._phoc_telemetry_require_ingest_allowed();
  if v_key = '' then
    raise exception 'idempotency_key_required';
  end if;

  insert into public.platform_health_uptime_samples (
    sampled_at, window_start, window_end, available, source, service_key,
    evidence, idempotency_key, ingested_by
  )
  values (
    coalesce((p_payload->>'sampled_at')::timestamptz, now()),
    coalesce((p_payload->>'window_start')::timestamptz, now() - interval '5 minutes'),
    coalesce((p_payload->>'window_end')::timestamptz, now()),
    coalesce((p_payload->>'available')::boolean, false),
    coalesce(nullif(p_payload->>'source', ''), 'authenticated_health_check'),
    coalesce(nullif(p_payload->>'service_key', ''), 'platform'),
    coalesce(p_payload->'evidence', '{}'::jsonb),
    v_key,
    auth.uid()
  )
  on conflict (idempotency_key) do update
    set evidence = excluded.evidence
  returning id into v_id;

  perform public._phoc256_log_audit(
    'ingest_uptime_sample',
    '{}'::jsonb,
    jsonb_build_object('id', v_id, 'idempotency_key', v_key)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'idempotency_key', v_key);
end;
$$;

create or replace function public.ingest_platform_health_service_observation(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_key text := coalesce(nullif(p_payload->>'idempotency_key', ''), '');
  v_service text := coalesce(nullif(p_payload->>'service_key', ''), '');
  v_status text := coalesce(nullif(p_payload->>'status', ''), 'unknown');
begin
  perform public._phoc_telemetry_require_ingest_allowed();
  if v_key = '' or v_service = '' then
    raise exception 'service_key_and_idempotency_key_required';
  end if;

  insert into public.platform_health_service_observations (
    service_key, status, observed_at, source, evidence, idempotency_key, ingested_by
  )
  values (
    v_service,
    v_status,
    coalesce((p_payload->>'observed_at')::timestamptz, now()),
    coalesce(nullif(p_payload->>'source', ''), 'authenticated_health_check'),
    coalesce(p_payload->'evidence', '{}'::jsonb),
    v_key,
    auth.uid()
  )
  on conflict (idempotency_key) do update
    set status = excluded.status,
        observed_at = excluded.observed_at,
        evidence = excluded.evidence
  returning id into v_id;

  perform public._phoc256_log_audit(
    'ingest_service_observation',
    '{}'::jsonb,
    jsonb_build_object('id', v_id, 'service_key', v_service, 'status', v_status)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'service_key', v_service);
end;
$$;

create or replace function public.ingest_platform_health_deployment_event(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_version text := coalesce(nullif(p_payload->>'version', ''), '');
  v_project text := nullif(p_payload->>'vercel_project_id', '');
  v_deployment text := nullif(p_payload->>'vercel_deployment_id', '');
  v_deployed_at timestamptz := coalesce((p_payload->>'deployed_at')::timestamptz, now());
  v_status text := coalesce(nullif(p_payload->>'deployment_status', ''), 'successful');
begin
  perform public._phoc_telemetry_require_ingest_allowed();
  if v_version = '' or v_deployed_at is null then
    raise exception 'version_and_deployed_at_required';
  end if;

  if v_project is not null and v_deployment is not null then
    select d.id into v_id
    from public.platform_health_deployments d
    where d.vercel_project_id = v_project
      and d.vercel_deployment_id = v_deployment
    limit 1;

    if v_id is not null then
      update public.platform_health_deployments
      set version = v_version,
          deployment_status = v_status,
          deployed_at = v_deployed_at,
          git_sha = nullif(p_payload->>'git_sha', ''),
          environment = nullif(p_payload->>'environment', ''),
          previous_version = nullif(p_payload->>'previous_version', ''),
          initiator = coalesce(p_payload->>'initiator', initiator),
          source = coalesce(nullif(p_payload->>'source', ''), source)
      where id = v_id;
    else
      insert into public.platform_health_deployments (
        version, previous_version, deployment_status, initiator, initiated_by, deployed_at,
        vercel_project_id, vercel_deployment_id, git_sha, environment, source
      )
      values (
        v_version,
        nullif(p_payload->>'previous_version', ''),
        v_status,
        coalesce(p_payload->>'initiator', 'vercel'),
        auth.uid(),
        v_deployed_at,
        v_project,
        v_deployment,
        nullif(p_payload->>'git_sha', ''),
        nullif(p_payload->>'environment', ''),
        coalesce(nullif(p_payload->>'source', ''), 'vercel_deployment_events')
      )
      returning id into v_id;
    end if;
  else
    insert into public.platform_health_deployments (
      version, previous_version, deployment_status, initiator, initiated_by, deployed_at,
      git_sha, environment, source
    )
    values (
      v_version,
      nullif(p_payload->>'previous_version', ''),
      v_status,
      coalesce(p_payload->>'initiator', ''),
      auth.uid(),
      v_deployed_at,
      nullif(p_payload->>'git_sha', ''),
      nullif(p_payload->>'environment', ''),
      coalesce(nullif(p_payload->>'source', ''), 'manual')
    )
    returning id into v_id;
  end if;

  perform public._phoc256_log_audit(
    'ingest_deployment_event',
    '{}'::jsonb,
    jsonb_build_object('id', v_id, 'version', v_version, 'vercel_deployment_id', v_deployment)
  );

  return jsonb_build_object('ok', true, 'id', v_id, 'version', v_version);
end;
$$;

revoke all on function public._phoc_telemetry_require_ingest_allowed() from public, anon, authenticated;
revoke all on function public._phoc_telemetry_compute_uptime_pct() from public, anon, authenticated;
revoke all on function public.ingest_platform_health_uptime_sample(jsonb) from public, anon;
revoke all on function public.ingest_platform_health_service_observation(jsonb) from public, anon;
revoke all on function public.ingest_platform_health_deployment_event(jsonb) from public, anon;

grant execute on function public.get_platform_health_operations_center() to authenticated;
grant execute on function public.ingest_platform_health_uptime_sample(jsonb) to authenticated;
grant execute on function public.ingest_platform_health_service_observation(jsonb) to authenticated;
grant execute on function public.ingest_platform_health_deployment_event(jsonb) to authenticated;

notify pgrst, 'reload schema';
