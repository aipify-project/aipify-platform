-- Global Announcement Center — read RPC STABLE-safe correction V3 (security)
-- Status: NOT APPLIED · exact owner YES required
-- Target order: Staging (auedugihkduoaikfusqe) first · Production only under separate YES
--
-- HOLD:
--   V1 SHA256 fbb6f2d08a0add8a5b7a9ab8247baf5e908c7215a3787967e6316f4df8bdf727 — not approved
--   V2 SHA256 b9cfcbebf636d10a2387cb9a81b797ded8f821af9252d90eaf3dce1eac83c3e7 — not approved
--     (granted authenticated EXECUTE on SECURITY DEFINER _gacc272_build_row without
--      its own platform-admin guard — authorization bypass risk)
--
-- ROOT CAUSE (Owner QA 05.12.2026):
--   get_global_announcement_center is STABLE but INSERT/UPDATE on empty/read.
--
-- V3 FIX:
--   1) Keep STABLE + SECURITY DEFINER + search_path=public on both functions
--   2) Remove seed INSERT and expire UPDATE from GET
--   3) Effective expired status read-only in filter, overview, and build_row
--   4) Delivery rate: COUNT/AVG of non-null delivery_success_rate only
--        · 0 measured rows → rate null, status=unavailable (not verified)
--        · measured rows with AVG 0 → rate 0, status=verified
--        · basis=mean_of_non_null_announcement_analytics_rates (unweighted mean)
--   5) LIMIT 50 via sorted subquery BEFORE jsonb_agg (created_at desc, id desc)
--   6) SECURITY: _gacc272_build_row
--        · requires platform admin (same gate as center RPC)
--        · REVOKE ALL from PUBLIC, anon, authenticated — not directly executable
--        · still callable from SECURITY DEFINER siblings owned by same owner
--          (get_global_announcement_center, record_global_announcement_action)
--   7) No seeding, expiration writes, sends, or invented metrics on GET
--
-- Does NOT reapply Phase 272. Does NOT broaden service_role grants.

-- ---------------------------------------------------------------------------
-- Internal row builder — least privilege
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
  -- Defense in depth: direct RPC callers must be platform admins.
  -- Nested calls from other SECURITY DEFINER admin RPCs inherit session auth.uid().
  perform public._gacc272_require_platform_admin();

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

-- Least privilege: not callable by untrusted roles (incl. authenticated).
revoke all on function public._gacc272_build_row(uuid) from public;
revoke all on function public._gacc272_build_row(uuid) from anon;
revoke all on function public._gacc272_build_row(uuid) from authenticated;
-- Intentionally NO grant execute to authenticated / anon / public.
-- Owner/definer of sibling SECURITY DEFINER RPCs retains internal call rights.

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

  -- Non-null measured rates only. avg() already ignores nulls; count(col) = non-null count.
  select avg(delivery_success_rate), count(delivery_success_rate)
  into v_delivery_rate, v_delivery_n
  from public.global_announcement_analytics;

  if coalesce(v_delivery_n, 0) = 0 then
    v_delivery_rate := null;
    v_delivery_status := 'unavailable';
    v_delivery_basis := null;
  else
    v_delivery_rate := round(v_delivery_rate, 1);
    v_delivery_status := 'verified';
    v_delivery_basis := 'mean_of_non_null_announcement_analytics_rates';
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
    'delivery_success_rate_sample_size', v_delivery_n,
    'messages_requiring_review', count(*) filter (
      where requires_approval and approval_status = 'pending'
    )
  ) into v_overview
  from public.global_announcements;

  select coalesce(jsonb_agg(public._gacc272_build_row(x.id) order by x.created_at desc, x.id desc), '[]'::jsonb)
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
    order by a.created_at desc, a.id desc
    limit 50
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object(
    'announcement_id', an.announcement_id,
    'title', a.title,
    'views', an.views,
    'email_opens', an.email_opens,
    'click_rate', an.click_rate,
    'delivery_success_rate', an.delivery_success_rate
  ) order by an.views desc, an.announcement_id desc), '[]'::jsonb)
  into v_analytics
  from public.global_announcement_analytics an
  join public.global_announcements a on a.id = an.announcement_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'announcement_id', l.announcement_id,
    'event_type', l.event_type,
    'summary', l.summary,
    'created_at', l.created_at
  ) order by l.created_at desc, l.id desc), '[]'::jsonb)
  into v_audit
  from (
    select *
    from public.global_announcement_audit_logs
    order by created_at desc, id desc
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

revoke all on function public.get_global_announcement_center(jsonb) from public;
revoke all on function public.get_global_announcement_center(jsonb) from anon;
grant execute on function public.get_global_announcement_center(jsonb) to authenticated;
-- No additional service_role grant (do not broaden).
