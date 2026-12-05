-- Platform Support — Mine-scoped counts V2 (PostgREST-safe overloads)
-- Status: NOT APPLIED · exact owner YES required
-- Target: Staging auedugihkduoaikfusqe first · Production separate YES
--
-- HOLD V1 SHA256=44628e136e2e4ac1002019de6dd7bab1bc0533acf796c36d7c93126026cf25df
--   Risk: uuid overload with DEFAULT NULL + zero-arg wrapper → ambiguous
--   PostgREST/SQL resolution for get_platform_app_portal_support_request_counts.
--
-- V2 FIX:
--   1) uuid overload REQUIRES p_assigned_support_owner_id (no DEFAULT)
--   2) zero-arg All wrapper calls scoped overload with explicit NULL::uuid
--   3) All (null) visibility + status buckets match live E2E closure zero-arg body
--      (web/partner platform-company channel rule; same KPI keys)
--   4) Mine filter: assigned_support_owner_id = p_assigned_support_owner_id
--   5) Non-auth backend errors re-raised distinctly (not rewritten as access denied)
--
-- Does NOT change list RPC. Does NOT invent tickets. Auth gate unchanged.
-- Preflight: capture live zero-arg pg_get_functiondef + ACL before apply.

create or replace function public.get_platform_app_portal_support_request_counts(
  p_assigned_support_owner_id uuid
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
      where r.status in ('open', 'in_review', 'reopened')
    )::integer,
    count(*) filter (
      where r.status in ('waiting_for_customer', 'waiting_for_aipify')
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
      where lower(coalesce(r.priority, '')) in ('critical', 'urgent', 'high')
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
      or coalesce(nullif(trim(r.channel), ''), 'app_portal') in ('web', 'partner')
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
    raise exception 'Support request counts unavailable: %', sqlerrm
      using errcode = 'P0001';
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts(uuid) from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts(uuid) to authenticated;

-- Zero-arg All counts — preserves existing PostgREST contract (no named args).
create or replace function public.get_platform_app_portal_support_request_counts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.get_platform_app_portal_support_request_counts(null::uuid);
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts() from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts() to authenticated;
