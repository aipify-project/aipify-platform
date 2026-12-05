-- ROLLBACK for platform_support_mine_scoped_counts_v2_1
-- Restores exact Staging live zero-arg body captured 2026-12-05
-- (def_sha256=e8ec7752048fc3312e8b1f7e31c85b10321708fdcfeda3f91a60e36d86e77492).
-- Does NOT reintroduce uuid DEFAULT NULL overload.
-- Status: NOT APPLIED · exact owner YES required

drop function if exists public.get_platform_app_portal_support_request_counts(uuid);

create or replace function public.get_platform_app_portal_support_request_counts()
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
    );

  return jsonb_build_object(
    'ok', true,
    'source', 'app_portal_support_requests',
    'privacy_note',
      'Counts are APP ticket SoT only. critical=urgent|critical (not high). high reported separately.',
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

revoke all on function public.get_platform_app_portal_support_request_counts() from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts() to authenticated;
