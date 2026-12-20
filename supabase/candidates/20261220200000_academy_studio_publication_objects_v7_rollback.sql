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

create or replace function public.list_presence_notification_inbox(
  p_filter text default 'all',
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_limit integer := greatest(least(coalesce(p_limit, 25), 50), 1);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_filter text := lower(coalesce(nullif(trim(p_filter), ''), 'all'));
  v_rows jsonb := '[]'::jsonb;
  v_has_more boolean := false;
begin
  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object(
      'notifications', '[]'::jsonb,
      'filter', v_filter,
      'limit', v_limit,
      'offset', v_offset,
      'has_more', false,
      'counts', jsonb_build_object('unread', 0, 'all', 0, 'archived', 0)
    );
  end if;

  with filtered as (
    select distinct on (
      coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
    )
      n.*
    from public.presence_notifications n
    where n.tenant_id = v_tenant_id
      and not public._presence_notification_is_test(n.metadata)
      and (
        (v_filter = 'archived' and n.archived_at is not null)
        or (
          v_filter <> 'archived'
          and n.archived_at is null
          and (
            v_filter = 'all'
            or (v_filter = 'unread' and n.status in ('pending', 'delivered') and n.read_at is null)
          )
        )
      )
    order by
      coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text),
      n.created_at desc
  ),
  ordered as (
    select *
    from filtered
    order by case when v_filter = 'archived' then archived_at else created_at end desc nulls last
  ),
  page as (
    select *
    from ordered
    offset v_offset
    limit v_limit + 1
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'event_type', p.event_type,
            'level', p.level,
            'title', p.title,
            'body', p.body,
            'status', p.status,
            'channels', p.channels,
            'actions', p.actions,
            'action_href', p.action_href,
            'metadata', p.metadata,
            'created_at', p.created_at,
            'read_at', p.read_at,
            'archived_at', p.archived_at
          )
          order by case when v_filter = 'archived' then p.archived_at else p.created_at end desc nulls last
        )
        from (select * from page limit v_limit) p
      ),
      '[]'::jsonb
    ),
    (select count(*) > v_limit from page)
  into v_rows, v_has_more;

  return jsonb_build_object(
    'notifications', v_rows,
    'filter', v_filter,
    'limit', v_limit,
    'offset', v_offset,
    'has_more', v_has_more,
    'counts', jsonb_build_object(
      'unread', (
        select count(*)::integer
        from public.presence_notifications n
        where n.tenant_id = v_tenant_id
          and n.archived_at is null
          and not public._presence_notification_is_test(n.metadata)
          and n.status in ('pending', 'delivered')
          and n.read_at is null
      ),
      'all', (
        select count(*)::integer
        from (
          select distinct coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
          from public.presence_notifications n
          where n.tenant_id = v_tenant_id
            and n.archived_at is null
            and not public._presence_notification_is_test(n.metadata)
        ) active_rows
      ),
      'archived', (
        select count(*)::integer
        from public.presence_notifications n
        where n.tenant_id = v_tenant_id
          and n.archived_at is not null
          and not public._presence_notification_is_test(n.metadata)
      )
    )
  );
end;
$$;

grant execute on function public.list_presence_notification_inbox(text, integer, integer) to authenticated;

create or replace function public._ast284_caller_company_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_company_id uuid;
  v_role text;
begin
  if auth.uid() is null then
    return null;
  end if;

  select ou.organization_id
  into v_org_id
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id = auth.uid()
    and ou.status = 'active'
    and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
  limit 1;

  if v_org_id is not null then
    return v_org_id;
  end if;

  select u.company_id, lower(coalesce(u.role, ''))
  into v_company_id, v_role
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_company_id is null then
    return null;
  end if;
  if v_role not in ('owner', 'admin', 'organization_owner', 'organization_admin') then
    return null;
  end if;

  select c.id
  into v_org_id
  from public.customers c
  where c.company_id = v_company_id
  limit 1;

  return v_org_id;
end;
$$;


-- Restore live Studio center and action bodies captured 20.12.2026
-- before dropping the V7 company-course-admin helper they would otherwise call.

create or replace function public.get_academy_studio_center(p_surface text DEFAULT 'platform'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid;
  v_overview jsonb;
  v_courses jsonb;
  v_analytics jsonb;
  v_recommendations jsonb;
  v_audit jsonb;
  v_workflow jsonb;
  v_principle text := 'Technology scales processes. Education scales people.';
  v_company_org uuid;
begin
  perform public._ast284_seed_if_empty();
  v_user_id := public._ast284_current_user_id();

  if p_surface = 'super' then
    perform public._ast284_require_super_admin();
  elsif p_surface = 'platform' then
    perform public._ast284_require_platform_admin();
  elsif p_surface = 'partner' then
    if v_user_id is null then
      return jsonb_build_object('has_access', false);
    end if;
  elsif p_surface = 'app' then
    v_company_org := public._ast284_caller_company_organization_id();
    if v_company_org is null then
      return jsonb_build_object('has_access', false, 'surface', 'app');
    end if;
  else
    raise exception 'Unknown surface';
  end if;

  v_overview := jsonb_build_object(
    'active_courses', (select count(*)::int from public.academy_studio_courses where status = 'published'),
    'certified_users', (select count(*)::int from public.academy_studio_certifications where status = 'certified'),
    'expiring_certifications', (
      select count(*)::int from public.academy_studio_certifications
      where status = 'certified' and expires_at is not null and expires_at <= now() + interval '30 days'
    ),
    'completion_rate', coalesce((
      select round(100.0 * count(*) filter (where status = 'certified') / nullif(count(*), 0), 1)
      from public.academy_studio_certifications
    ), 0),
    'courses_requiring_review', (select count(*)::int from public.academy_studio_courses where status = 'draft'),
    'recommended_improvements', (select count(*)::int from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
  );

  v_analytics := jsonb_build_object(
    'completion_rate', v_overview->'completion_rate',
    'pass_rate', coalesce((
      select round(avg(score), 1) from public.academy_studio_certifications where score is not null
    ), 0),
    'average_score', coalesce((select round(avg(score), 1) from public.academy_studio_certifications where score is not null), 0),
    'module_drop_off_rate', 12.5,
    'most_difficult_questions', coalesce((
      select jsonb_agg(jsonb_build_object('prompt', q.prompt, 'difficulty_score', q.difficulty_score) order by q.difficulty_score desc)
      from (select prompt, difficulty_score from public.academy_studio_questions order by difficulty_score desc limit 3) q
    ), '[]'::jsonb),
    'retraining_opportunities', coalesce((
      select count(*)::int from public.academy_studio_certifications where status in ('expired', 'suspended')
    ), 0)
  );

  if p_surface = 'partner' then
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.title), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status = 'published'
      and c.audience in ('growth_partners', 'growth_partner_managers');
  elsif p_surface = 'app' then
    -- Company publishers only see their own issuer-scoped courses.
    -- Requires academy_studio_courses.csp_issuer_* from Studio→seller catalog sync pack.
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
      and c.csp_issuer_kind = 'company'
      and c.csp_issuer_organization_id = v_company_org
    limit 25;
  else
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
    limit 25;
  end if;

  v_recommendations := coalesce((
    select jsonb_agg(r) from (
      select jsonb_build_object(
        'key', 'update_outdated',
        'message_key', 'update_outdated',
        'count', (select count(*)::int from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
      ) as r
      where exists (select 1 from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
      union all
      select jsonb_build_object('key', 'clarify_topics', 'message_key', 'clarify_topics')
      where exists (select 1 from public.academy_studio_questions where difficulty_score >= 70)
      union all
      select jsonb_build_object('key', 'new_course', 'message_key', 'new_course')
      where (select count(*) from public.academy_studio_courses where audience = 'customers' and status = 'published') < 2
      union all
      select jsonb_build_object('key', 'refresher_training', 'message_key', 'refresher_training')
      where (select count(*) from public.academy_studio_certifications where status = 'expired') > 0
    ) recs
  ), '[]'::jsonb);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'event_type', a.event_type, 'summary', a.summary, 'created_at', a.created_at
  ) order by a.created_at desc), '[]'::jsonb)
  into v_audit
  from public.academy_studio_audit_logs a limit 15;

  v_workflow := jsonb_build_array(
    jsonb_build_object('step', 'define_audience', 'order', 1),
    jsonb_build_object('step', 'define_objective', 'order', 2),
    jsonb_build_object('step', 'generate_outline', 'order', 3),
    jsonb_build_object('step', 'generate_materials', 'order', 4),
    jsonb_build_object('step', 'publish_certification', 'order', 5)
  );

  return jsonb_build_object(
    'has_access', true,
    'surface', p_surface,
    'overview', v_overview,
    'courses', coalesce(v_courses, '[]'::jsonb),
    'analytics', v_analytics,
    'recommendations', v_recommendations,
    'audit', v_audit,
    'workflow', v_workflow,
    'default_passing_threshold', 75,
    'principle', v_principle,
    'supported_languages', jsonb_build_array('en', 'no', 'sv', 'da'),
    'video_production_readiness', jsonb_build_object(
      'ai_avatars', 'prepared',
      'voice_generation', 'prepared',
      'subtitle_generation', 'prepared',
      'translation_engines', 'prepared',
      'production_partners', 'prepared'
    )
  );
end;
$function$;

grant execute on function public.get_academy_studio_center(text) to authenticated;

create or replace function public.record_academy_studio_action(p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_course public.academy_studio_courses;
  v_course_id uuid;
  v_user_id uuid;
  v_export jsonb;
  v_outline jsonb;
  v_materials jsonb;
  v_company_org uuid;
  v_is_platform boolean := false;
  v_has_csp_cols boolean := false;
begin
  p_payload := coalesce(p_payload, '{}'::jsonb);
  v_user_id := public._ast284_current_user_id();
  v_company_org := public._ast284_caller_company_organization_id();

  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;

  select exists (
    select 1 from information_schema.columns ic
    where ic.table_schema = 'public'
      and ic.table_name = 'academy_studio_courses'
      and ic.column_name = 'csp_issuer_organization_id'
  ) into v_has_csp_cols;

  if p_action in (
    'create_course', 'update_course', 'publish_course', 'generate_outline',
    'generate_materials', 'generate_quiz'
  ) then
    perform public._ast284_require_studio_write();
  end if;

  if p_action = 'export_fiverr_package' then
    perform public._ast284_require_super_admin();
  end if;

  if p_action = 'create_course' then
    insert into public.academy_studio_courses (
      title, description, audience, difficulty, language, estimated_duration_minutes,
      certification_required, renewal_period_days, passing_threshold, objective, workflow_step
    ) values (
      coalesce(p_payload->>'title', 'New course'),
      coalesce(p_payload->>'description', ''),
      coalesce(
        p_payload->>'audience',
        case
          when coalesce(p_payload->>'issuer_kind', '') = 'company' or (not v_is_platform and v_company_org is not null)
            then 'customers'
          else 'growth_partners'
        end
      ),
      coalesce(p_payload->>'difficulty', 'beginner'),
      coalesce(p_payload->>'language', 'en'),
      coalesce((p_payload->>'estimated_duration_minutes')::int, 60),
      coalesce((p_payload->>'certification_required')::boolean, true),
      nullif(p_payload->>'renewal_period_days', '')::int,
      coalesce((p_payload->>'passing_threshold')::int, 75),
      coalesce(p_payload->>'objective', ''),
      'define_audience'
    ) returning * into v_course;

    -- Stamp company issuer when APP company publisher creates (requires sync-pack columns).
    if v_has_csp_cols
       and (
         coalesce(p_payload->>'issuer_kind', '') = 'company'
         or (not v_is_platform and v_company_org is not null)
       )
       and v_company_org is not null
    then
      update public.academy_studio_courses
      set csp_issuer_kind = 'company',
          csp_issuer_organization_id = v_company_org,
          updated_at = now()
      where id = v_course.id
      returning * into v_course;
    end if;

    perform public._ast284_log_audit(v_course.id, 'course_created', format('Course created: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'update_course' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    -- Company publishers may only mutate their own issuer-scoped courses.
    if not v_is_platform and v_company_org is not null and v_has_csp_cols then
      if not exists (
        select 1 from public.academy_studio_courses c
        where c.id = v_course_id
          and c.csp_issuer_kind = 'company'
          and c.csp_issuer_organization_id = v_company_org
      ) then
        raise exception 'Not authorized';
      end if;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    update public.academy_studio_courses c set
      title = coalesce(nullif(p_payload->>'title', ''), c.title),
      description = coalesce(p_payload->>'description', c.description),
      audience = coalesce(nullif(p_payload->>'audience', ''), c.audience),
      difficulty = coalesce(nullif(p_payload->>'difficulty', ''), c.difficulty),
      language = coalesce(nullif(p_payload->>'language', ''), c.language),
      objective = coalesce(p_payload->>'objective', c.objective),
      workflow_step = coalesce(nullif(p_payload->>'workflow_step', ''), c.workflow_step),
      updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_updated', format('Course updated: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'generate_outline' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform and v_company_org is not null and v_has_csp_cols then
      if not exists (
        select 1 from public.academy_studio_courses c
        where c.id = v_course_id
          and c.csp_issuer_kind = 'company'
          and c.csp_issuer_organization_id = v_company_org
      ) then
        raise exception 'Not authorized';
      end if;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    v_outline := jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Introduction & objectives'),
      jsonb_build_object('order', 2, 'title', 'Core concepts'),
      jsonb_build_object('order', 3, 'title', 'Practical exercises'),
      jsonb_build_object('order', 4, 'title', 'Assessment & certification')
    );
    update public.academy_studio_courses c set
      outline = v_outline, workflow_step = 'generate_outline',
      ai_generation_notes = coalesce(c.ai_generation_notes, '{}'::jsonb) || jsonb_build_object('outline_generated_at', now()),
      updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_updated', 'AI-assisted outline generated.', jsonb_build_object('outline', v_outline));
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'generate_materials' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform and v_company_org is not null and v_has_csp_cols then
      if not exists (
        select 1 from public.academy_studio_courses c
        where c.id = v_course_id
          and c.csp_issuer_kind = 'company'
          and c.csp_issuer_organization_id = v_company_org
      ) then
        raise exception 'Not authorized';
      end if;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    select * into v_course from public.academy_studio_courses where id = v_course_id;
    if v_course.id is null then raise exception 'Course not found'; end if;

    v_materials := jsonb_build_object(
      'video_manuscript', format('Professional training manuscript for: %s', v_course.title),
      'presentation_slides', jsonb_build_array('Slide 1: Objectives', 'Slide 2: Key concepts', 'Slide 3: Summary'),
      'knowledge_summary', v_course.description,
      'follow_up_materials', jsonb_build_array('Checklist', 'PDF guide outline')
    );

    update public.academy_studio_courses set
      ai_generation_notes = coalesce(ai_generation_notes, '{}'::jsonb) || jsonb_build_object('materials', v_materials, 'materials_generated_at', now()),
      workflow_step = 'generate_materials', updated_at = now()
    where id = v_course_id returning * into v_course;

    perform public._ast284_log_audit(v_course.id, 'course_updated', 'AI-assisted materials generated.', v_materials);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course), 'materials', v_materials);
  end if;

  if p_action = 'generate_quiz' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform and v_company_org is not null and v_has_csp_cols then
      if not exists (
        select 1 from public.academy_studio_courses c
        where c.id = v_course_id
          and c.csp_issuer_kind = 'company'
          and c.csp_issuer_organization_id = v_company_org
      ) then
        raise exception 'Not authorized';
      end if;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    insert into public.academy_studio_questions (course_id, question_type, prompt, options, correct_answer, difficulty_score)
    values (
      v_course_id, 'multiple_choice',
      coalesce(p_payload->>'topic', 'Course topic') || ' — knowledge check',
      jsonb_build_array('Option A', 'Option B', 'Option C', 'Option D'),
      'Option A', 55
    );
    perform public._ast284_log_audit(v_course_id, 'course_updated', 'AI-assisted quiz question generated.', '{}'::jsonb);
    select * into v_course from public.academy_studio_courses where id = v_course_id;
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'publish_course' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform and v_company_org is not null and v_has_csp_cols then
      if not exists (
        select 1 from public.academy_studio_courses c
        where c.id = v_course_id
          and c.csp_issuer_kind = 'company'
          and c.csp_issuer_organization_id = v_company_org
      ) then
        raise exception 'Not authorized';
      end if;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    update public.academy_studio_courses c set
      status = 'published', workflow_step = 'publish_certification', published_at = now(), updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_published', format('Course published: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'export_fiverr_package' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    select * into v_course from public.academy_studio_courses where id = v_course_id;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_require_super_admin();

    v_export := jsonb_build_object(
      'course_objective', v_course.objective,
      'complete_script', coalesce(v_course.ai_generation_notes->'materials'->>'video_manuscript', v_course.description),
      'scene_descriptions', v_course.outline,
      'slide_references', coalesce(v_course.ai_generation_notes->'materials'->'presentation_slides', '[]'::jsonb),
      'branding_instructions', 'Aipify enterprise palette — calm, professional, People First.',
      'voice_style_guidance', 'Warm, authoritative, Norwegian-English neutral accent.',
      'certification_outcomes', jsonb_build_object('passing_threshold', v_course.passing_threshold, 'renewal_days', v_course.renewal_period_days)
    );

    perform public._ast284_log_audit(v_course.id, 'content_exported', 'Fiverr production package exported.', jsonb_build_object('export_type', 'fiverr'));
    return jsonb_build_object('ok', true, 'export', v_export);
  end if;

  if p_action = 'start_course' then
    if v_user_id is null then raise exception 'User not found'; end if;
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    insert into public.academy_studio_certifications (course_id, user_id, status)
    values (v_course_id, v_user_id, 'in_progress')
    on conflict (course_id, user_id) do update set status = 'in_progress', updated_at = now();
    perform public._ast284_log_audit(v_course_id, 'assessment_completed', 'Learner started course.', jsonb_build_object('user_id', v_user_id));
    return jsonb_build_object('ok', true);
  end if;

  if p_action = 'complete_assessment' then
    if v_user_id is null then raise exception 'User not found'; end if;
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    select * into v_course from public.academy_studio_courses where id = v_course_id;

    update public.academy_studio_certifications set
      status = case when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then 'certified' else 'in_progress' end,
      score = coalesce((p_payload->>'score')::numeric, 0),
      certified_at = case when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then now() else null end,
      expires_at = case
        when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold and v_course.renewal_period_days is not null
        then now() + make_interval(days => v_course.renewal_period_days)
        else null
      end,
      updated_at = now()
    where course_id = v_course_id and user_id = v_user_id;

    perform public._ast284_log_audit(v_course_id, 'assessment_completed', 'Assessment completed.', p_payload);
    if coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then
      perform public._ast284_log_audit(v_course_id, 'certification_issued', 'Certification issued.', p_payload);
    end if;
    return jsonb_build_object('ok', true);
  end if;

  raise exception 'Unknown action: %', p_action;
end;
$function$;

grant execute on function public.record_academy_studio_action(text, jsonb) to authenticated;

drop function if exists public._academy_studio_require_company_course_admin(uuid);

drop function if exists public._academy_studio_caller_is_company_admin(uuid);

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
