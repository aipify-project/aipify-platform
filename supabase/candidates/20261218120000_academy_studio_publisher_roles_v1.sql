-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Purpose: Allow Platform Admin and APP company owners/admins to create/publish
-- Academy Studio courses (not only super_admin). Keep export_fiverr super-only.
-- Adds surface=app to get_academy_studio_center with company-scoped course list.
-- Depends on: phase284 Academy Studio + (optional) csp_* columns from Studio sync pack.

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

create or replace function public._ast284_is_company_publisher()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public._ast284_caller_company_organization_id() is not null;
end;
$$;

create or replace function public._ast284_require_studio_write()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_super boolean := false;
  v_is_platform boolean := false;
begin
  select exists (
    select 1 from public.platform_admins pa
    where pa.auth_user_id = auth.uid() and pa.role = 'super_admin'
  ) into v_is_super;

  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;

  if v_is_super or v_is_platform or public._ast284_is_company_publisher() then
    return;
  end if;

  raise exception 'Not authorized';
end;
$$;

create or replace function public.get_academy_studio_center(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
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
$$;

create or replace function public.record_academy_studio_action(
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
$$;

grant execute on function public.get_academy_studio_center(text) to authenticated;
grant execute on function public.record_academy_studio_action(text, jsonb) to authenticated;
