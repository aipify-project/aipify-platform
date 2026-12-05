-- Platform Support — Mine-scoped counts V2.1 (matches live Staging All semantics)
-- Status: NOT APPLIED · exact owner YES required
-- Target: Staging auedugihkduoaikfusqe first · Production separate YES
--
-- HOLD:
--   V1 SHA256=44628e136e2e4ac1002019de6dd7bab1bc0533acf796c36d7c93126026cf25df
--   V2 SHA256=b651b70763fec81c1f43606b6c55ce6de8e948cfee90c70b5377fd64d8dcab53
--     (critical included 'high'; dropped live separate `high` KPI — silent All regression)
--
-- Staging RO preflight 2026-12-05 (auedugihkduoaikfusqe):
--   live zero-arg def_sha256=e8ec7752048fc3312e8b1f7e31c85b10321708fdcfeda3f91a60e36d86e77492
--   critical = urgent|critical only; high reported separately
--   no uuid overload yet; list lacks p_assigned_support_owner_id (Mine list still client-scoped)
--
-- V2.1 FIX:
--   1) uuid overload REQUIRED (no DEFAULT) + zero-arg wrapper NULL::uuid
--   2) All (null) body = exact live Staging counts (incl. high + structured non-auth error)
--   3) Mine filter when uuid set: assigned_support_owner_id = p_assigned_support_owner_id
--   4) Same web/partner visibility as live list/counts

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
  v_high integer := 0;
begin
  perform public._ppsf258_require_platform_access();

  select
    count(*)::integer,
    count(*) filter (where r.status in ('open', 'in_review', 'reopened'))::integer,
    count(*) filter (where r.status in ('waiting_for_customer', 'waiting_for_aipify'))::integer,
    count(*) filter (where r.status = 'waiting_for_aipify')::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened', 'waiting_for_aipify', 'in_progress', 'new')
    )::integer,
    count(*) filter (where r.status in ('resolved', 'closed', 'archived'))::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) in ('critical', 'urgent')
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (where r.status = 'in_progress')::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) = 'high'
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer
  into v_total, v_open, v_waiting, v_waiting_aipify, v_needs, v_resolved, v_critical, v_in_progress, v_high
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
      'Counts are APP ticket SoT only. critical=urgent|critical (not high). high reported separately.',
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
      'high', v_high,
      'in_progress', v_in_progress
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    return jsonb_build_object(
      'ok', false,
      'source', 'app_portal_support_requests',
      'error', 'internal_error',
      'diagnostic_code', sqlstate
    );
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts(uuid) from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts(uuid) to authenticated;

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
