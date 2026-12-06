-- Nondestructive Production rollback for Operations Health telemetry ingestion V1.
-- Restores fail-closed get/build_services from health RPC ensure V1 (null uptime,
-- unknown without evidence). Does NOT drop telemetry tables or delete history rows.
-- Does NOT re-enable invent-green 99.9 uptime.
-- Drop ingest RPCs only; settings/samples/observations retained for recovery.

drop function if exists public.ingest_platform_health_uptime_sample(jsonb);
drop function if exists public.ingest_platform_health_service_observation(jsonb);
drop function if exists public.ingest_platform_health_deployment_event(jsonb);
drop function if exists public._phoc_telemetry_require_ingest_allowed();
drop function if exists public._phoc_telemetry_compute_uptime_pct();

-- Restore build_services from ensure V1 (no observation table preference)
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
begin
  for v_row in select * from jsonb_array_elements(public._phoc256_service_catalog())
  loop
    v_key := v_row->>'key';
    v_status := public._phoc256_derive_service_status(v_key);
    v_services := v_services || jsonb_build_array(
      jsonb_build_object(
        'key', v_key,
        'label', v_row->>'label',
        'status', v_status,
        'checked_at', case when v_status = 'unknown' then null else now() end
      )
    );
  end loop;
  return v_services;
end;
$$;

-- Restore get RPC: platform_uptime_pct always null (no sample computation)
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
begin
  perform public._phoc256_require_platform_health_admin();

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

  select jsonb_build_object(
    'version', d.version,
    'previous_version', d.previous_version,
    'deployed_at', d.deployed_at,
    'initiator', d.initiator,
    'status', d.deployment_status
  )
  into v_current_deployment
  from public.platform_health_deployments d
  order by d.deployed_at desc
  limit 1;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', d.id,
      'version', d.version,
      'previous_version', d.previous_version,
      'deployed_at', d.deployed_at,
      'initiator', d.initiator,
      'status', d.deployment_status
    )
    order by d.deployed_at desc
  ), '[]'::jsonb)
  into v_deployment_history
  from (
    select * from public.platform_health_deployments order by deployed_at desc limit 10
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

-- Keep ingestion_enabled=false if settings row exists
update public.platform_health_telemetry_settings
set ingestion_enabled = false,
    updated_at = now(),
    notes = 'rollback applied — ingest RPCs dropped; history retained; ingestion_enabled=false'
where id = 1;

notify pgrst, 'reload schema';
