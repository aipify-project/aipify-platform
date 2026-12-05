-- CAPTURE ONLY — not executed
-- provolatile=s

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
$function$
;
