-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES
-- Adds waiting_for_aipify and needs_attention without inventing zeros.
-- Target: Production qbcqoixhrvhnuwphefvw. Staging auedugihkduoaikfusqe first if desired.
-- Depends on: get_platform_app_portal_support_request_counts LIVE.
-- Rollback: restore prior function from Production catalog.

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
    )::integer
  into v_total, v_open, v_waiting, v_waiting_aipify, v_needs, v_resolved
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
      'Counts are APP ticket SoT only. Do not display alongside usage_statistics.support_requests_handled as one metric.',
    'counts', jsonb_build_object(
      'total', v_total,
      'open', v_open,
      'waiting', v_waiting,
      'waiting_for_aipify', v_waiting_aipify,
      'needs_attention', v_needs,
      'resolved_or_closed', v_resolved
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

revoke all on function public.get_platform_app_portal_support_request_counts() from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts() to authenticated, service_role;
