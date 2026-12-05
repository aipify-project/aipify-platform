-- Global Announcement Center — read RPC STABLE-safe correction V2
-- Status: NOT APPLIED · exact owner YES required
-- Target order: Staging (auedugihkduoaikfusqe) first · Production only under separate YES
--
-- HOLD on V1 (SHA256 fbb6f2d0…): owner rejected invented delivery-rate default,
-- LIMIT-after-agg, and incomplete effective-expired alignment.
--
-- ROOT CAUSE (Owner QA 05.12.2026):
--   public.get_global_announcement_center is LANGUAGE plpgsql STABLE
--   but seeds rows (INSERT) and expires rows (UPDATE) on empty/read.
--   Postgres rejects INSERT/UPDATE in non-volatile functions →
--   API fails → UI "Announcement Center is temporarily unavailable".
--
-- V2 FIX:
--   1) Keep STABLE + SECURITY DEFINER + platform admin gate + search_path=public
--   2) Remove seed INSERT and expire UPDATE from the GET path
--   3) Effective expired status is computed read-only in filter, overview, and
--      _gacc272_build_row returned rows (no writes)
--   4) delivery_success_rate: null when no analytics rows; verified 0 when avg=0;
--      never invent a placeholder rate. Overview includes delivery_success_rate_status +
--      delivery_success_rate_basis when verified.
--      Contract: when verified, rate = ROUND(AVG(delivery_success_rate), 1)
--      across global_announcement_analytics rows (mean of stored per-announcement
--      rates — not a weighted global send denominator; documented as such).
--   5) LIMIT 50 via sorted subquery BEFORE jsonb_agg
--   6) No seeding, expiration writes, sends, or fake metrics on GET
--
-- Does NOT reapply Phase 272 full stack. Does NOT send email/push.

-- ---------------------------------------------------------------------------
-- Read-only row builder: effective status without mutating stored status
-- ---------------------------------------------------------------------------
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
  v_effective_status text;
begin
  select * into v_a from public.global_announcements where id = p_id;
  if v_a.id is null then return null; end if;

  v_effective_status := case
    when v_a.status = 'published'
      and v_a.expire_at is not null
      and v_a.expire_at < now()
    then 'expired'
    else v_a.status
  end;

  select * into v_analytics from public.global_announcement_analytics where announcement_id = p_id;

  return jsonb_build_object(
    'id', v_a.id,
    'title', v_a.title,
    'summary', v_a.summary,
    'full_content', v_a.full_content,
    'category', v_a.category,
    'audience', v_a.audience,
    'status', v_effective_status,
    'stored_status', v_a.status,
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

revoke all on function public._gacc272_build_row(uuid) from public, anon;
grant execute on function public._gacc272_build_row(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Center read RPC
-- ---------------------------------------------------------------------------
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
  v_delivery_rate numeric;
  v_delivery_n bigint;
  v_delivery_status text;
  v_delivery_basis text;
begin
  perform public._gacc272_require_platform_admin();

  v_category := nullif(p_filters->>'category', '');
  v_audience := nullif(p_filters->>'audience', '');
  v_status := nullif(p_filters->>'status', '');
  v_country := nullif(p_filters->>'country', '');
  v_language := nullif(p_filters->>'language', '');
  v_plan := nullif(p_filters->>'plan', '');

  -- Verified delivery data only. No invented default rate.
  select avg(delivery_success_rate), count(*)
  into v_delivery_rate, v_delivery_n
  from public.global_announcement_analytics;

  if coalesce(v_delivery_n, 0) = 0 then
    v_delivery_rate := null;
    v_delivery_status := 'unavailable';
    v_delivery_basis := null;
  else
    v_delivery_rate := round(v_delivery_rate, 1);
    v_delivery_status := 'verified';
    v_delivery_basis := 'mean_of_announcement_analytics_rows';
  end if;

  select jsonb_build_object(
    'active_announcements', count(*) filter (
      where status = 'published'
        and (expire_at is null or expire_at >= now())
    ),
    'scheduled_messages', count(*) filter (where status = 'scheduled'),
    'draft_messages', count(*) filter (where status = 'draft'),
    'expired_announcements', count(*) filter (
      where (
        status = 'expired'
        or (
          status = 'published'
          and expire_at is not null
          and expire_at < now()
        )
      )
    ),
    'targeted_campaigns', count(*) filter (where audience <> 'all_customers'),
    'delivery_success_rate', v_delivery_rate,
    'delivery_success_rate_status', v_delivery_status,
    'delivery_success_rate_basis', v_delivery_basis,
    'messages_requiring_review', count(*) filter (
      where requires_approval and approval_status = 'pending'
    )
  ) into v_overview
  from public.global_announcements;

  -- Limit BEFORE aggregate so >50 rows never inflate jsonb_agg then discard.
  select coalesce(jsonb_agg(public._gacc272_build_row(x.id) order by x.created_at desc), '[]'::jsonb)
  into v_announcements
  from (
    select a.id, a.created_at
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
    order by a.created_at desc
    limit 50
  ) x;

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
  from (
    select *
    from public.global_announcement_audit_logs
    order by created_at desc
    limit 40
  ) l;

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

-- Admin gate helper remains read-only (no table writes). Confirm grants unchanged:
-- _gacc272_require_platform_admin is SECURITY DEFINER + search_path=public
-- and raises when not public.is_platform_admin().
-- Tables remain revoke-all from authenticated/anon (Phase 272).
