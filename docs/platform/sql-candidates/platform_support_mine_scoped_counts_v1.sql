-- Platform Support — Mine-scoped counts (same assignee filter as list)
-- Status: NOT APPLIED · exact owner YES required
-- Target: Staging auedugihkduoaikfusqe first · Production separate YES
--
-- PROBLEM: get_platform_app_portal_support_request_counts() is global-only.
-- Mine tab KPIs cannot use Core totals for assigned tickets without inventing
-- page-scoped numbers as full Mine totals.
--
-- FIX: optional p_assigned_support_owner_id (null = all, as today).
-- When set, counts filter assigned_support_owner_id = p_assigned_support_owner_id
-- using the same company/channel visibility rules as the list RPC.
--
-- Does NOT change list RPC. Does NOT invent tickets. Auth gate unchanged.
-- Based on live E2E closure counts body shape (platform access + APP SoT).

create or replace function public.get_platform_app_portal_support_request_counts(
  p_assigned_support_owner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open integer := 0;
  v_waiting integer := 0;
  v_waiting_aipify integer := 0;
  v_needs integer := 0;
  v_resolved integer := 0;
  v_total integer := 0;
  v_critical integer := 0;
  v_in_progress integer := 0;
begin
  perform public._ppsf258_require_platform_access();

  select
    count(*)::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened', 'new')
    )::integer,
    count(*) filter (
      where r.status in ('waiting_for_customer', 'waiting_for_aipify', 'waiting_internal')
    )::integer,
    count(*) filter (
      where r.status = 'waiting_for_aipify'
    )::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened', 'waiting_for_aipify', 'in_progress', 'new')
    )::integer,
    count(*) filter (
      where r.status in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) in ('critical', 'urgent')
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (
      where r.status = 'in_progress'
    )::integer
  into v_total, v_open, v_waiting, v_waiting_aipify, v_needs, v_resolved, v_critical, v_in_progress
  from public.app_portal_support_requests r
  join public.companies c on c.id = r.company_id
  where (
      coalesce(c.is_platform, false) = false
      or coalesce(nullif(trim(r.channel), ''), 'app_portal') in ('web', 'partner', 'merchant')
    )
    and (
      p_assigned_support_owner_id is null
      or r.assigned_support_owner_id = p_assigned_support_owner_id
    );

  return jsonb_build_object(
    'ok', true,
    'source', 'app_portal_support_requests',
    'privacy_note',
      'Counts are APP ticket SoT only. Do not display alongside usage_statistics.support_requests_handled as one metric.',
    'filters', jsonb_build_object(
      'assigned_support_owner_id', p_assigned_support_owner_id
    ),
    'counts', jsonb_build_object(
      'total', v_total,
      'open', v_open,
      'waiting', v_waiting,
      'waiting_for_aipify', v_waiting_aipify,
      'needs_attention', v_needs,
      'resolved_or_closed', v_resolved,
      'critical', v_critical,
      'in_progress', v_in_progress
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    raise exception 'Platform portal access denied';
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts(uuid) from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts(uuid) to authenticated;

-- Keep zero-arg overload callable during rollout (delegates to scoped null).
create or replace function public.get_platform_app_portal_support_request_counts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.get_platform_app_portal_support_request_counts(null);
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts() from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts() to authenticated;
