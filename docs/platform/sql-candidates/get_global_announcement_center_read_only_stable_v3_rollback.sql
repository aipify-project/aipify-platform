-- ROLLBACK / recovery for get_global_announcement_center_read_only_stable_v3
-- Status: NOT APPLIED · exact owner YES required to execute
--
-- Restores PRE-V3 function bodies from sealed capture + Phase 272 build_row.
-- WARNING: Restoring get_global_announcement_center reintroduces the original
-- STABLE + INSERT/UPDATE defect (Announcement Center unavailable on empty).
--
-- ACL policy on recovery (do NOT regrant insecure helper access):
--   _gacc272_build_row: REVOKE ALL from PUBLIC, anon, authenticated
--     (never GRANT EXECUTE to authenticated — that was the V2 security defect)
--   get_global_announcement_center: REVOKE public/anon; GRANT authenticated
-- Prefer replacing this ACL block with the exact preflight ACL capture from the
-- target environment when that capture differs.
--
-- Self-contained for Management API (no \i).

create or replace function public._gacc272_build_row(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_a public.global_announcements;
  v_analytics public.global_announcement_analytics;
begin
  select * into v_a from public.global_announcements where id = p_id;
  if v_a.id is null then return null; end if;

  select * into v_analytics from public.global_announcement_analytics where announcement_id = p_id;

  return jsonb_build_object(
    'id', v_a.id,
    'title', v_a.title,
    'summary', v_a.summary,
    'full_content', v_a.full_content,
    'category', v_a.category,
    'audience', v_a.audience,
    'status', v_a.status,
    'delivery_channels', v_a.delivery_channels,
    'publish_at', v_a.publish_at,
    'expire_at', v_a.expire_at,
    'scheduled_at', v_a.scheduled_at,
    'requires_approval', v_a.requires_approval,
    'approval_status', v_a.approval_status,
    'created_by', v_a.created_by,
    'audience_filters', v_a.audience_filters,
    'created_at', v_a.created_at,
    'analytics', case when v_analytics.announcement_id is null then null else jsonb_build_object(
      'views', v_analytics.views,
      'email_opens', v_analytics.email_opens,
      'click_rate', v_analytics.click_rate,
      'delivery_success_rate', v_analytics.delivery_success_rate
    ) end
  );
end;
$$;

revoke all on function public._gacc272_build_row(uuid) from public;
revoke all on function public._gacc272_build_row(uuid) from anon;
revoke all on function public._gacc272_build_row(uuid) from authenticated;
-- No GRANT to authenticated (V2 insecure grant must not return).

CREATE OR REPLACE FUNCTION public.get_global_announcement_center(p_filters jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  if not exists (select 1 from public.global_announcements limit 1) then
    insert into public.global_announcements (
      title, summary, full_content, category, audience, status,
      delivery_channels, publish_at, scheduled_at, created_by, requires_approval, approval_status
    ) values
      (
        'Platform maintenance window — March 2026',
        'Scheduled maintenance for core infrastructure upgrades.',
        'Aipify will perform scheduled maintenance to improve platform stability. Services remain available with brief notification delays.',
        'maintenance_notice', 'all_customers', 'published',
        '["in_app","email","dashboard_banner","notification_center"]'::jsonb,
        now() - interval '3 days', now() - interval '5 days', 'Platform Ops', false, 'not_required'
      ),
      (
        'Skills Marketplace experience now available',
        'New premium Skills Marketplace for Business and Enterprise customers.',
        'The Skills Marketplace provides curated operational capabilities with governance and performance insights.',
        'feature_release', 'enterprise_customers', 'published',
        '["in_app","notification_center"]'::jsonb,
        now() - interval '7 days', null, 'Product Team', false, 'not_required'
      ),
      (
        'Q2 Growth Partner program update',
        'Updated commission structure and onboarding materials.',
        'Growth Partners receive refreshed onboarding guides and quarterly performance reporting.',
        'growth_partner_update', 'growth_partners', 'scheduled',
        '["email","notification_center"]'::jsonb,
        null, now() + interval '10 days', 'Partner Success', true, 'pending'
      ),
      (
        'Security advisory — credential rotation reminder',
        'Reminder to review API keys and rotate credentials where appropriate.',
        'As part of ongoing security hygiene, review developer settings and rotate credentials that have not been updated in 90 days.',
        'security_notification', 'all_customers', 'draft',
        '["email","in_app"]'::jsonb,
        null, null, 'Trust & Security', true, 'pending'
      );

    insert into public.global_announcement_analytics (announcement_id, views, email_opens, click_rate, delivery_success_rate)
    select a.id, 1240, 680, 18.5, 99.1
    from public.global_announcements a
    where a.status = 'published'
    limit 1;
  end if;

  update public.global_announcements
  set status = 'expired', updated_at = now()
  where status = 'published'
    and expire_at is not null
    and expire_at < now();

  select coalesce(avg(delivery_success_rate), 98.5) into v_delivery_rate
  from public.global_announcement_analytics;

  select jsonb_build_object(
    'active_announcements', count(*) filter (where status = 'published'),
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
    and (v_status is null or a.status = v_status)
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
$function$;

revoke all on function public.get_global_announcement_center(jsonb) from public;
revoke all on function public.get_global_announcement_center(jsonb) from anon;
grant execute on function public.get_global_announcement_center(jsonb) to authenticated;
