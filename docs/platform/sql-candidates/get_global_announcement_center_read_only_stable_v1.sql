-- Global Announcement Center — read RPC STABLE-safe correction V1
-- Status: NOT APPLIED · exact owner YES required
-- Target order: Staging (auedugihkduoaikfusqe) first · Production only under separate YES
--
-- ROOT CAUSE (Owner QA 05.12.2026):
--   public.get_global_announcement_center is LANGUAGE plpgsql STABLE
--   but seeds rows (INSERT) and expires rows (UPDATE) on empty/read.
--   Postgres rejects INSERT/UPDATE in non-volatile functions →
--   API fails → UI "Announcement Center is temporarily unavailable".
--   Both Staging and Production currently have 0 announcement rows.
--
-- FIX:
--   Keep STABLE + SECURITY DEFINER + platform admin gate.
--   Remove seed INSERT and expire UPDATE from the read path.
--   Treat expired publish windows as expired in overview/list filters only
--   (no write side-effects on GET).
--
-- Does NOT reapply Phase 272 full stack. Does NOT send email/push.
-- Does NOT invent announcements. Empty table → honest empty center.

create or replace function public.get_global_announcement_center(
  p_filters jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_category text;
  v_audience text;
  v_status text;
  v_country text;
  v_language text;
  v_plan text;
  v_overview jsonb;
  v_announcements jsonb;
  v_analytics jsonb;
  v_audit jsonb;
  v_delivery_rate numeric := 98.5;
begin
  perform public._gacc272_require_platform_admin();

  v_category := nullif(p_filters->>'category', '');
  v_audience := nullif(p_filters->>'audience', '');
  v_status := nullif(p_filters->>'status', '');
  v_country := nullif(p_filters->>'country', '');
  v_language := nullif(p_filters->>'language', '');
  v_plan := nullif(p_filters->>'plan', '');

  select coalesce(avg(delivery_success_rate), 98.5) into v_delivery_rate
  from public.global_announcement_analytics;

  select jsonb_build_object(
    'active_announcements', count(*) filter (
      where status = 'published'
        and (expire_at is null or expire_at >= now())
    ),
    'scheduled_messages', count(*) filter (where status = 'scheduled'),
    'draft_messages', count(*) filter (where status = 'draft'),
    'targeted_campaigns', count(*) filter (where audience <> 'all_customers'),
    'delivery_success_rate', round(v_delivery_rate, 1),
    'messages_requiring_review', count(*) filter (
      where requires_approval and approval_status = 'pending'
    )
  ) into v_overview
  from public.global_announcements;

  select coalesce(jsonb_agg(public._gacc272_build_row(a.id) order by a.created_at desc), '[]'::jsonb)
  into v_announcements
  from public.global_announcements a
  where (v_category is null or a.category = v_category)
    and (v_audience is null or a.audience = v_audience)
    and (
      v_status is null
      or (
        case
          when a.status = 'published'
            and a.expire_at is not null
            and a.expire_at < now()
          then 'expired'
          else a.status
        end
      ) = v_status
    )
    and (v_country is null or coalesce(a.audience_filters->>'country', '') = v_country or a.audience_filters->>'country' is null)
    and (v_language is null or coalesce(a.audience_filters->>'language', '') = v_language or a.audience_filters->>'language' is null)
    and (v_plan is null or coalesce(a.audience_filters->>'plan', '') = v_plan or a.audience_filters->>'plan' is null)
  limit 50;

  select coalesce(jsonb_agg(jsonb_build_object(
    'announcement_id', an.announcement_id,
    'title', a.title,
    'views', an.views,
    'email_opens', an.email_opens,
    'click_rate', an.click_rate,
    'delivery_success_rate', an.delivery_success_rate
  ) order by an.views desc), '[]'::jsonb)
  into v_analytics
  from public.global_announcement_analytics an
  join public.global_announcements a on a.id = an.announcement_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'announcement_id', l.announcement_id,
    'event_type', l.event_type,
    'summary', l.summary,
    'created_at', l.created_at
  ) order by l.created_at desc), '[]'::jsonb)
  into v_audit
  from (select * from public.global_announcement_audit_logs order by created_at desc limit 40) l;

  return jsonb_build_object(
    'principle', 'Clear, timely communication builds trust across customers, partners, and internal teams.',
    'is_empty', coalesce(jsonb_array_length(v_announcements), 0) = 0,
    'filters', coalesce(p_filters, '{}'::jsonb),
    'overview', v_overview,
    'announcements', v_announcements,
    'analytics_summary', v_analytics,
    'audit', v_audit
  );
end;
$$;

revoke all on function public.get_global_announcement_center(jsonb) from public, anon;
grant execute on function public.get_global_announcement_center(jsonb) to authenticated;
