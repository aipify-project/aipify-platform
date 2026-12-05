-- Nondestructive Staging rollback for health Operations Center RPC ensure.
-- Restores fail-open invent-green derive + invented uptime from phase256 shapes.
-- Does NOT drop tables (data-preserving). Does NOT delete incidents/alerts/deployments.

create or replace function public._phoc256_derive_service_status(p_service_key text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_open_incidents integer := 0;
  v_failed_jobs integer := 0;
  v_payment_failures integer := 0;
  v_maintenance boolean := false;
begin
  select count(*)::int
  into v_open_incidents
  from public.platform_health_incidents i
  where i.service_key = p_service_key
    and i.status <> 'resolved';

  if v_open_incidents > 0 then
    return 'incident';
  end if;

  if to_regclass('public.platform_updates') is not null then
    select exists (
      select 1
      from public.platform_updates u
      where u.status in ('scheduled', 'in_progress')
    )
    into v_maintenance;

    if v_maintenance and p_service_key in ('database', 'background_jobs', 'notification_services') then
      return 'maintenance';
    end if;
  end if;

  if to_regclass('public.platform_playbook_executions') is not null then
    select count(*)::int
    into v_failed_jobs
    from public.platform_playbook_executions e
    where e.outcome = 'failed'
      and e.executed_at >= now() - interval '24 hours';
  end if;

  select count(*)::int
  into v_payment_failures
  from public.platform_health_alerts a
  where a.category = 'payment_failure'
    and a.resolution_status <> 'resolved'
    and a.created_at >= now() - interval '24 hours';

  if p_service_key = 'payment_infrastructure' and v_payment_failures > 0 then
    return 'degraded';
  end if;

  if p_service_key in ('background_jobs', 'notification_services') and v_failed_jobs > 0 then
    return 'degraded';
  end if;

  if exists (
    select 1 from public.platform_health_alerts a
    where a.resolution_status <> 'resolved'
      and (
        (p_service_key = 'email_delivery' and a.category = 'email_delivery')
        or (p_service_key = 'marketplace_services' and a.category = 'marketplace')
        or (p_service_key = 'notification_services' and a.category = 'notification')
        or (p_service_key = 'authentication' and a.category = 'authentication_anomaly')
        or a.category = 'service_interruption'
      )
  ) then
    return 'degraded';
  end if;

  return 'operational';
end;
$$;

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
begin
  for v_row in select * from jsonb_array_elements(public._phoc256_service_catalog())
  loop
    v_key := v_row->>'key';
    v_services := v_services || jsonb_build_array(
      jsonb_build_object(
        'key', v_key,
        'label', v_row->>'label',
        'status', public._phoc256_derive_service_status(v_key),
        'checked_at', now()
      )
    );
  end loop;
  return v_services;
end;
$$;

-- Restore invented uptime constant (phase256 behavior) for rollback only.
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
  v_uptime numeric := 99.9;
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

  select count(*)::int into v_open_incidents
  from public.platform_health_incidents where status <> 'resolved';

  select count(*)::int into v_resolved_incidents_month
  from public.platform_health_incidents
  where status = 'resolved'
    and coalesce(resolved_at, updated_at) >= date_trunc('month', now());

  select count(*)::int into v_critical_alerts
  from public.platform_health_alerts
  where resolution_status <> 'resolved' and severity = 'critical';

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
    'incidents', '[]'::jsonb,
    'resolved_incidents', '[]'::jsonb,
    'alerts', '[]'::jsonb,
    'deployment', coalesce(v_current_deployment, '{}'::jsonb),
    'deployment_history', v_deployment_history,
    'audit_logs', '[]'::jsonb,
    'can_manage', public.is_platform_admin()
  );
end;
$$;

notify pgrst, 'reload schema';
