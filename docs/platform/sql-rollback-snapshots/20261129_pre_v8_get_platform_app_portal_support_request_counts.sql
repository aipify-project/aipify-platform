-- ROLLBACK SNAPSHOT — Production qbcqoixhrvhnuwphefvw
-- Captured before YES_SUPPORT_CORE_V7_PRODUCTION_ITEMS_1_2_3 item 2.
-- src_md5 before: c41e3887d78abdf6624a6ad177307031

CREATE OR REPLACE FUNCTION public.get_platform_app_portal_support_request_counts()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $BODY$

declare
  v_open integer := 0;
  v_waiting integer := 0;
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
      where r.status in ('resolved', 'closed', 'archived')
    )::integer
  into v_total, v_open, v_waiting, v_resolved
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

$BODY$;
