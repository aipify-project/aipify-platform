-- ROLLBACK CANDIDATE for 20261220200000_academy_studio_publication_objects_v7.sql
-- Drops V7 authorization helpers and V7/V6-only publication controls.
-- Leaves additive category/progress tables and existing Academy records,
-- certificates, exam gates, and seller catalog rows.
-- Restores a format-only language check. Does not reapply rejected V6.
-- Restores the live list_presence_notifications body captured 20.12.2026
-- before dropping Academy notification visibility helpers.

create or replace function public.list_presence_notifications(
  p_limit integer default 20,
  p_unread_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object('notifications', '[]'::jsonb, 'unread_count', 0);
  end if;

  return jsonb_build_object(
    'notifications', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'event_type', d.event_type,
            'level', d.level,
            'title', d.title,
            'body', d.body,
            'status', d.status,
            'channels', d.channels,
            'actions', d.actions,
            'action_href', d.action_href,
            'metadata', d.metadata,
            'created_at', d.created_at,
            'read_at', d.read_at,
            'archived_at', d.archived_at
          )
          order by d.created_at desc
        )
        from (
          select distinct on (
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
          ) n.*
          from public.presence_notifications n
          where n.tenant_id = v_tenant_id
            and n.archived_at is null
            and not public._presence_notification_is_test(n.metadata)
            and (
              not p_unread_only
              or (
                n.status in ('pending', 'delivered')
                and n.read_at is null
              )
            )
          order by
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text),
            n.created_at desc
        ) d
        limit greatest(p_limit, 1)
      ),
      '[]'::jsonb
    ),
    'unread_count', (
      select count(*)::integer
      from public.presence_notifications n
      where n.tenant_id = v_tenant_id
        and n.archived_at is null
        and not public._presence_notification_is_test(n.metadata)
        and n.status in ('pending', 'delivered')
        and n.read_at is null
    )
  );
end;
$$;

grant execute on function public.list_presence_notifications(integer, boolean) to authenticated;

drop trigger if exists academy_studio_courses_language_guard on public.academy_studio_courses;
drop function if exists public._academy_studio_courses_language_guard();
drop function if exists public.list_academy_studio_certificates(text);
drop function if exists public.list_academy_studio_participants(text);
drop function if exists public.record_academy_studio_lesson_progress(uuid, uuid);
drop function if exists public.reorder_academy_studio_modules(uuid, uuid[]);
drop function if exists public.delete_academy_studio_module(uuid);
drop function if exists public.upsert_academy_studio_module(uuid, text, uuid, text, jsonb, integer, integer);
drop function if exists public._academy_studio_require_course_write(uuid);
drop function if exists public._academy_studio_sanitize_module_content(jsonb);
drop function if exists public._academy_studio_safe_http_url(text);
drop function if exists public.archive_academy_studio_course(uuid);
drop function if exists public.unpublish_academy_studio_course(uuid);
drop function if exists public.archive_academy_studio_category(text, uuid);
drop function if exists public.update_academy_studio_category(text, uuid, text, text, integer);
drop function if exists public.notify_academy_course_published(uuid, text, text, text);
drop function if exists public.complete_academy_studio_course(uuid);
drop function if exists public.enroll_academy_studio_course(uuid);
drop function if exists public.list_academy_learner_studio_courses();
drop function if exists public.assign_academy_studio_course_category(uuid, uuid);
drop function if exists public.upsert_academy_studio_category(text, text, text);
drop function if exists public.list_academy_studio_categories(text);
drop function if exists public._academy_studio_notification_visible(text, jsonb);
drop function if exists public._academy_studio_learner_may_access(uuid);
drop function if exists public._academy_studio_user_may_access(uuid, uuid);
drop function if exists public._academy_studio_user_matches_any_org(text, uuid);
drop function if exists public._academy_studio_user_belongs_to_tenant(uuid, uuid);
drop function if exists public._academy_studio_user_org_id(uuid);
drop function if exists public._academy_studio_audience_matches_caller(text, uuid);
drop function if exists public._academy_studio_audience_matches_user(text, uuid, uuid);
drop function if exists public._academy_studio_user_company_seller(uuid, uuid);
drop function if exists public._academy_studio_user_aipify_seller(uuid);
drop function if exists public._academy_studio_caller_is_org_member(uuid);
drop function if exists public._academy_studio_user_is_org_member(uuid, uuid);
drop function if exists public._academy_studio_caller_org_role(uuid);
drop function if exists public._academy_studio_user_org_role(uuid, uuid);
drop function if exists public._academy_studio_caller_seller_blocked();
drop function if exists public._academy_studio_user_seller_blocked(uuid);
drop function if exists public._academy_studio_status_training(text);
drop function if exists public._academy_studio_status_blocked(text);
drop function if exists public._academy_studio_require_surface_write(text);
drop function if exists public._academy_studio_language_allowed(text);
drop function if exists public._academy_studio_language_format_ok(text);
drop function if exists public._academy_v2_caller_organization_id();

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_language_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_language_check
  check (language ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$');
