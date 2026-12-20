-- ROLLBACK for Academy V4 Production combined parity and dual-gate pack.
-- Restores the Production pre-apply function bodies: seed-on-read, numeric
-- readiness least(100, participation + 20), and partner-gated exam RPCs.
-- Does not install null readiness. Does not delete certificates, progress,
-- or seller status. Leaves additive learner_auth_user_id and issued_positions
-- columns. Does not restore partner_id NOT NULL if learner-only rows exist.

drop function if exists public.csp_sync_academy_learner_certification();
drop function if exists public._csp_academy_bind_learner_certifications();
drop function if exists public.csp_get_academy_exam_session_questions(text);
drop function if exists public._csp_academy_training_identity();
drop function if exists public._csp_academy_issued_question_count(public.csp_academy_courses, text, integer);
drop function if exists public._csp_academy_course_product_key(public.csp_academy_courses);
drop function if exists public._csp_caller_authorized_for_org(uuid);
drop function if exists public._csp_academy_status_training(text);
drop function if exists public._csp_academy_status_blocked(text);

create or replace function public.get_academy_dashboard()
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
AS $$
declare
  v_tenant_id uuid;
  v_settings public.academy_settings;
  v_metrics jsonb;
  v_user_id uuid;
begin
  v_tenant_id := public._aac_require_tenant();
  v_user_id := public._aac_auth_user_id();
  v_settings := public._aac_ensure_settings(v_tenant_id);
  perform public._aac_seed_paths(v_tenant_id);
  perform public._aac_seed_courses(v_tenant_id);
  perform public._aac_seed_progress(v_tenant_id);
  perform public._aac_seed_recommendations(v_tenant_id);
  perform public._aac_seed_badges(v_tenant_id);
  perform public._aac_seed_events(v_tenant_id);
  perform public._aac_seed_community(v_tenant_id);
  v_metrics := public._aac_org_metrics(v_tenant_id);
  perform public._aac_trust_explanation(v_tenant_id, (v_metrics->>'readiness_score')::numeric);

  return jsonb_build_object(
    'has_customer', true,
    'human_oversight_required', true,
    'philosophy', 'Empowering people to work smarter with AI.',
    'safety_note', 'The Academy complements the Knowledge Center — structured education for capability development.',
    'academy_enabled', v_settings.academy_enabled,
    'microlearning_enabled', v_settings.microlearning_enabled,
    'role_based_recommendations', v_settings.role_based_recommendations,
    'certification_prep_enabled', v_settings.certification_prep_enabled,
    'readiness_score', v_metrics->'readiness_score',
    'participation_pct', v_metrics->'participation_pct',
    'completion_rate_pct', v_metrics->'completion_rate_pct',
    'courses_completed', v_metrics->'courses_completed',
    'courses_in_progress', v_metrics->'courses_in_progress',
    'certification_progress_pct', v_metrics->'certification_progress_pct',
    'learning_pillars', jsonb_build_array(
      jsonb_build_object('pillar', 'customer_learning', 'label', public._aac_pillar_label('customer_learning')),
      jsonb_build_object('pillar', 'professional_development', 'label', public._aac_pillar_label('professional_development')),
      jsonb_build_object('pillar', 'partner_education', 'label', public._aac_pillar_label('partner_education')),
      jsonb_build_object('pillar', 'executive_education', 'label', public._aac_pillar_label('executive_education'))
    ),
    'access_levels', jsonb_build_array('Public Learning', 'Customer Learning', 'Partner Learning', 'Enterprise Learning', 'Certification Programs'),
    'learning_formats', jsonb_build_array(
      'Video lessons', 'Written guides', 'Interactive tutorials', 'Downloadable playbooks',
      'Templates', 'Case studies', 'Quizzes', 'Assessments', 'Microlearning modules'
    ),
    'learning_paths', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', lp.id, 'path_key', lp.path_key, 'title', lp.title, 'description', lp.description,
        'pillar', lp.pillar, 'pillar_label', public._aac_pillar_label(lp.pillar),
        'access_level', lp.access_level, 'target_roles', lp.target_roles
      ) order by lp.sort_order)
      from public.academy_learning_paths lp where lp.tenant_id = v_tenant_id and lp.status = 'active'
    ), '[]'::jsonb),
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'course_key', c.course_key, 'title', c.title, 'description', c.description,
        'format_type', c.format_type, 'content_type', c.content_type,
        'duration_minutes', c.duration_minutes, 'access_level', c.access_level,
        'path_title', lp.title
      ) order by c.duration_minutes)
      from public.academy_courses c
      left join public.academy_learning_paths lp on lp.id = c.path_id
      where c.tenant_id = v_tenant_id and c.status = 'active' limit 20
    ), '[]'::jsonb),
    'course_progress', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cp.id, 'course_title', c.title, 'status', cp.status,
        'progress_pct', cp.progress_pct, 'completed_at', cp.completed_at
      ) order by cp.progress_pct desc)
      from public.academy_course_progress cp
      join public.academy_courses c on c.id = cp.course_id
      where cp.tenant_id = v_tenant_id and (cp.user_id = v_user_id or cp.user_id is null) limit 15
    ), '[]'::jsonb),
    'digital_badges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'title', b.title, 'badge_type', b.badge_type, 'earned_at', b.earned_at
      ) order by b.earned_at desc)
      from public.academy_digital_badges b
      where b.tenant_id = v_tenant_id and (b.user_id = v_user_id or b.user_id is null) limit 10
    ), '[]'::jsonb),
    'recommendations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'title', r.title, 'description', r.description,
        'reason', r.reason, 'priority', r.priority, 'target_role', r.target_role, 'status', r.status
      ) order by case r.priority when 'high' then 1 when 'medium' then 2 else 3 end)
      from public.academy_learning_recommendations r
      where r.tenant_id = v_tenant_id and r.status = 'open' limit 10
    ), '[]'::jsonb),
    'organizational_reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'report_type', r.report_type, 'title', r.title,
        'summary', r.summary, 'metrics', r.metrics
      ))
      from public.academy_organizational_reports r where r.tenant_id = v_tenant_id
    ), '[]'::jsonb),
    'academy_events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'event_type', e.event_type, 'title', e.title,
        'description', e.description, 'scheduled_at', e.scheduled_at, 'status', e.status
      ) order by e.scheduled_at asc)
      from public.academy_events e where e.tenant_id = v_tenant_id and e.status = 'scheduled'
    ), '[]'::jsonb),
    'community_resources', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cr.id, 'title', cr.title, 'description', cr.description,
        'resource_type', cr.resource_type, 'status', cr.status
      ))
      from public.academy_community_resources cr where cr.tenant_id = v_tenant_id and cr.status = 'published'
    ), '[]'::jsonb),
    'role_based_learning', jsonb_build_array(
      jsonb_build_object('role', 'Support Agent', 'topics', jsonb_build_array('Ticket optimization', 'Knowledge usage', 'Escalation handling')),
      jsonb_build_object('role', 'Administrator', 'topics', jsonb_build_array('Configuration', 'Governance controls', 'User management')),
      jsonb_build_object('role', 'Executive', 'topics', jsonb_build_array('Reporting', 'Strategic oversight', 'Adoption metrics'))
    ),
    'continuous_learning', jsonb_build_array(
      'Monthly learning campaigns', 'Feature update briefings',
      'Annual recertification', 'Learning challenges'
    ),
    'ai_learning_assistant', jsonb_build_object(
      'capabilities', jsonb_build_array(
        'Answer learning questions', 'Recommend resources',
        'Explain concepts', 'Suggest next learning steps'
      ),
      'note', 'Educational support through Aipify Assistant — integrated with Knowledge Center.'
    ),
    'briefings', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'summary', b.summary, 'created_at', b.created_at)
        order by b.created_at desc)
      from public.academy_briefings b where b.tenant_id = v_tenant_id limit 5
    ), '[]'::jsonb),
    'integrations', jsonb_build_object(
      'knowledge_center', 'FAQ recommendations and contextual learning links',
      'partner_certification', 'Certification preparation paths',
      'enterprise_deployment', 'Executive and admin education',
      'billing_commercial', 'Entitlement-based access control',
      'learning_engine', 'Distinct from AI adaptive learning at /app/learning'
    )
  );
end; $$;
create or replace function public.generate_academy_briefing()
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
AS $$
declare
  v_tenant_id uuid;
  v_metrics jsonb;
  v_id uuid;
  v_summary text;
begin
  v_tenant_id := public._aac_require_tenant();
  perform public._aac_ensure_settings(v_tenant_id);
  perform public._aac_seed_paths(v_tenant_id);
  perform public._aac_seed_courses(v_tenant_id);
  perform public._aac_seed_progress(v_tenant_id);
  perform public._aac_seed_recommendations(v_tenant_id);
  perform public._aac_seed_badges(v_tenant_id);
  perform public._aac_seed_events(v_tenant_id);
  perform public._aac_seed_community(v_tenant_id);
  v_metrics := public._aac_org_metrics(v_tenant_id);
  perform public._aac_trust_explanation(v_tenant_id, (v_metrics->>'readiness_score')::numeric);

  v_summary := 'Academy readiness ' || (v_metrics->>'readiness_score') || '/100 — ' ||
    (v_metrics->>'courses_completed') || ' courses completed, ' ||
    (v_metrics->>'courses_in_progress') || ' in progress';

  insert into public.academy_briefings (tenant_id, summary, content)
  values (v_tenant_id, v_summary, v_metrics) returning id into v_id;

  perform public._aac_log_audit(v_tenant_id, 'briefing_generated', v_summary, 'executive_briefing',
    jsonb_build_object('briefing_id', v_id));

  return jsonb_build_object('briefing_id', v_id, 'summary', v_summary);
end; $$;
create or replace function public._aac_org_metrics(p_tenant_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
AS $$
declare
  v_total int; v_completed int; v_in_progress int; v_participation numeric;
begin
  select count(*), count(*) filter (where status = 'completed'), count(*) filter (where status = 'in_progress')
  into v_total, v_completed, v_in_progress from public.academy_course_progress where tenant_id = p_tenant_id;

  v_participation := case when v_total = 0 then 0 else round(100.0 * (v_completed + v_in_progress) / greatest(v_total, 1), 1) end;

  delete from public.academy_organizational_reports where tenant_id = p_tenant_id;
  insert into public.academy_organizational_reports (tenant_id, report_type, title, summary, metrics)
  values
    (p_tenant_id, 'participation', 'Learning Participation', 'Team engagement with Academy content.',
      jsonb_build_object('participation_pct', v_participation, 'active_learners', v_in_progress + v_completed)),
    (p_tenant_id, 'completion', 'Completion Rates', 'Course completion across the organization.',
      jsonb_build_object('completed', v_completed, 'in_progress', v_in_progress, 'completion_rate_pct', case when v_total = 0 then 0 else round(100.0 * v_completed / v_total, 1) end)),
    (p_tenant_id, 'readiness', 'Team Readiness', 'Organizational readiness indicators.',
      jsonb_build_object('readiness_score', least(100, v_participation + 20), 'skill_maturity', 'developing'));

  return jsonb_build_object(
    'participation_pct', v_participation,
    'completion_rate_pct', case when v_total = 0 then 0 else round(100.0 * v_completed / v_total, 1) end,
    'courses_completed', v_completed,
    'courses_in_progress', v_in_progress,
    'readiness_score', least(100, v_participation + 20),
    'certification_progress_pct', 35
  );
end; $$;
create or replace function public._ast284_seed_if_empty()
 returns void
 language plpgsql
 security definer
 set search_path = public
AS $$
declare v_course_id uuid;
begin
  if exists (select 1 from public.academy_studio_courses limit 1) then return; end if;

  insert into public.academy_studio_courses (
    title, description, audience, difficulty, language, estimated_duration_minutes,
    certification_required, renewal_period_days, passing_threshold, status, workflow_step,
    objective, outline, content_types, published_at
  ) values (
    'Growth Partner Onboarding',
    'Professional onboarding for new Growth Partners — certification required.',
    'growth_partners', 'beginner', 'en', 120, true, 365, 75, 'published', 'publish_certification',
    'Enable Growth Partners to represent Aipify professionally and guide customers with confidence.',
    jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Welcome & Aipify Values'),
      jsonb_build_object('order', 2, 'title', 'Product Overview'),
      jsonb_build_object('order', 3, 'title', 'Customer Onboarding Process'),
      jsonb_build_object('order', 4, 'title', 'Certification Assessment')
    ),
    jsonb_build_array('course_module', 'quiz', 'certification_program', 'checklist'),
    now() - interval '14 days'
  ) returning id into v_course_id;

  insert into public.academy_studio_modules (course_id, module_order, module_type, title, content, estimated_minutes)
  values
    (v_course_id, 1, 'video_lesson', 'Welcome to Aipify Growth Partners',
     jsonb_build_object('script', 'Introduce Aipify mission, People First principles, and partner expectations.'), 20),
    (v_course_id, 2, 'reading', 'Enterprise Billing Overview',
     jsonb_build_object('summary', 'Subscription tiers, license center, and renewal workflows.'), 25),
    (v_course_id, 3, 'scenario_exercise', 'Customer Onboarding Walkthrough',
     jsonb_build_object('scenario', 'Guide a new customer through install and first-week success.'), 30),
    (v_course_id, 4, 'assessment', 'Certification Quiz',
     jsonb_build_object('passing_threshold', 75), 45);

  insert into public.academy_studio_questions (course_id, question_type, prompt, options, correct_answer, difficulty_score)
  values
    (v_course_id, 'multiple_choice', 'What is the default payment grace period for customers?',
     jsonb_build_array('1 day', '3 days', '7 days', '14 days'), '3 days', 40),
    (v_course_id, 'true_false', 'Growth Partners may impersonate Aipify support staff.',
     jsonb_build_array('True', 'False'), 'False', 30),
    (v_course_id, 'scenario_based', 'A customer asks you to bypass billing approval. What do you recommend?',
     jsonb_build_array('Approve immediately', 'Escalate to Aipify support', 'Ignore the request', 'Share admin credentials'),
     'Escalate to Aipify support', 70);

  insert into public.academy_studio_courses (
    title, description, audience, difficulty, language, status, workflow_step, objective
  ) values (
    'Shopify Installation Training',
    'Installation training for Shopify customers — draft outline ready for AI generation.',
    'customers', 'intermediate', 'en', 'draft', 'generate_outline',
    'Help customers install Aipify on Shopify confidently within 30 minutes.'
  );

  perform public._ast284_log_audit(null, 'course_created', 'Academy Studio seeded with starter courses.', '{}'::jsonb);
end; $$;
create or replace function public.csp_list_eligible_academy_courses(p_locale text DEFAULT 'en'::text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_courses jsonb := '[]'::jsonb;
  v_platform_name text := 'Aipify Group AS';
  v_platform_org text := '937978960';
  v_platform_country text := 'Norway';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'courses', '[]'::jsonb);
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'partner_not_found', 'courses', '[]'::jsonb);
  end if;
  if v_partner.status not in ('approved', 'active', 'certified', 'in_academy') then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible', 'courses', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.course_key), '[]'::jsonb)
  into v_courses
  from (
    select
      c.course_key,
      case
        when c.issuer_kind = 'company' then coalesce(
          p.product_key,
          public._csp_normalize_academy_product_key('c_' || left(replace(c.id::text, '-', ''), 16))
        )
        else coalesce(p.product_key, c.course_key)
      end as product_key,
      coalesce(
        nullif(public._csp_academy_pick_locale(c.title_blocks, v_locale), ''),
        coalesce(p.product_key, c.course_key)
      ) as title,
      public._csp_academy_pick_locale(c.summary_blocks, v_locale) as summary,
      c.title_blocks,
      c.summary_blocks,
      c.chapter_count,
      c.exam_question_count,
      greatest(1, ceil(c.pass_score::numeric * greatest(c.exam_question_count, 1) / 100.0)::int) as pass_correct,
      c.artwork_url,
      (exists (select 1 from public.csp_academy_questions q where q.course_id = c.id)
        or c.issuer_kind = 'platform') as content_available,
      c.issuer_organization_id,
      jsonb_build_object(
        'kind', c.issuer_kind,
        'legal_name', case
          when c.issuer_kind = 'platform' then v_platform_name
          else coalesce(ident.identity ->> 'legal_name', o.name, '')
        end,
        'organization_number', case
          when c.issuer_kind = 'platform' then v_platform_org
          else ident.identity ->> 'organization_number'
        end,
        'country', case
          when c.issuer_kind = 'platform' then v_platform_country
          else ident.identity ->> 'country'
        end,
        'logo_url', case
          when c.issuer_kind = 'platform' then null
          else coalesce(ident.identity ->> 'logo_url', o.branding_logo_url)
        end,
        'organization_id', c.issuer_organization_id
      ) as issuer
    from public.csp_academy_courses c
    left join public.csp_sales_products p on p.id = c.product_id
    left join public.organizations o on o.id = c.issuer_organization_id
    left join lateral (
      select public._csp_company_issuer_identity(c.issuer_organization_id) as identity
    ) ident on c.issuer_kind = 'company'
    where c.published = true
      and (
        (c.issuer_kind = 'platform' and c.audience in ('aipify_sellers', 'both'))
        or (
          c.issuer_kind = 'company'
          and c.audience in ('company_sellers', 'both')
          and c.issuer_organization_id is not null
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> ''
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> v_platform_name
          and public._csp_partner_authorized_for_org(v_partner.id, c.issuer_organization_id)
        )
      )
  ) x
  where length(btrim(x.issuer ->> 'legal_name')) > 0;

  return jsonb_build_object(
    'ok', true,
    'ready', true,
    'locale', v_locale,
    'courses', coalesce(v_courses, '[]'::jsonb)
  );
end;
$$;
create or replace function public.csp_begin_academy_exam_session(p_course_id uuid, p_product_key text, p_mode text, p_ttl_seconds integer DEFAULT 14400)
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_course public.csp_academy_courses%rowtype;
  v_mode text := lower(btrim(coalesce(p_mode, '')));
  v_ttl integer := greatest(300, least(coalesce(p_ttl_seconds, 14400), 28800));
  v_row public.csp_academy_active_exam_sessions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if v_mode not in ('practice', 'certification') then
    return jsonb_build_object('ok', false, 'error', 'invalid_mode');
  end if;
  if p_course_id is null or length(btrim(coalesce(p_product_key, ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_course');
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'partner_not_found');
  end if;
  if v_partner.status not in ('approved', 'active', 'certified', 'in_academy') then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible');
  end if;

  select * into v_course from public.csp_academy_courses where id = p_course_id and published;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'course_not_found');
  end if;

  insert into public.csp_academy_active_exam_sessions (
    partner_id, auth_user_id, course_id, product_key, mode, expires_at
  ) values (
    v_partner.id, v_uid, v_course.id, btrim(p_product_key), v_mode, now() + make_interval(secs => v_ttl)
  )
  on conflict (auth_user_id) do update set
    partner_id = excluded.partner_id,
    course_id = excluded.course_id,
    product_key = excluded.product_key,
    mode = excluded.mode,
    started_at = now(),
    expires_at = excluded.expires_at,
    abandoned_at = null,
    submitted_at = null
  returning * into v_row;

  perform public._csp_audit(
    v_uid, 'partner', 'academy_exam_session_begin',
    'csp_academy_active_exam_sessions', v_row.id,
    jsonb_build_object('course_id', v_course.id, 'product_key', v_row.product_key, 'mode', v_row.mode)
  );

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'expires_at', v_row.expires_at
  );
end;
$$;
create or replace function public.csp_get_academy_exam_session_for_auth(p_auth_user_id uuid DEFAULT NULL::uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_row public.csp_academy_active_exam_sessions%rowtype;
  v_service boolean := public._csp_is_service_role();
begin
  if p_auth_user_id is not null then
    if not v_service then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    v_target := p_auth_user_id;
  else
    if v_uid is null then
      return jsonb_build_object('ok', false, 'error', 'unauthorized');
    end if;
    v_target := v_uid;
  end if;

  select * into v_row
  from public.csp_academy_active_exam_sessions
  where auth_user_id = v_target
    and submitted_at is null
    and abandoned_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('ok', true, 'active', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'started_at', v_row.started_at,
    'expires_at', v_row.expires_at,
    'reason', 'kompis_disabled_during_exam'
  );
end;
$$;
create or replace function public.csp_record_academy_attempt(p_course_id uuid, p_score_pct numeric, p_passed boolean, p_answers jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_course public.csp_academy_courses%rowtype;
  v_total integer;
  v_correct integer;
  v_score integer;
  v_passed boolean;
  v_attempt_id uuid;
  v_cert_status text := null;
  v_submitted integer;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then
    return jsonb_build_object('found', false, 'error', 'invalid_answers');
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid for update;
  if not found then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;
  if v_partner.status not in ('approved','active','certified','in_academy') then
    return jsonb_build_object('found', false, 'error', 'partner_not_eligible');
  end if;

  select * into v_course from public.csp_academy_courses where id = p_course_id and published;
  if not found then
    return jsonb_build_object('found', false, 'error', 'course_not_found');
  end if;

  if (select count(*) from public.csp_academy_attempts
      where partner_id = v_partner.id and course_id = v_course.id
        and submitted_at > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('found', false, 'error', 'attempt_limit_reached');
  end if;

  -- Require a full exam-sized answer set (15..25). Fewer answers cannot pass.
  select count(*) into v_submitted
  from jsonb_object_keys(p_answers) k
  where k ~ '^[0-9]+$' or k ~ '^[0-9a-f-]{36}$';

  if v_submitted < 15 or v_submitted > 25 then
    return jsonb_build_object('found', false, 'error', 'invalid_exam_size', 'submitted', v_submitted);
  end if;

  -- Score ONLY questions present in p_answers (exam subset), never the whole bank.
  select count(*),
         count(*) filter (where
           coalesce(p_answers -> q.id::text, p_answers -> q.position::text) =
           case when jsonb_typeof(q.answer_key) = 'object' and q.answer_key ? 'correct'
                then q.answer_key -> 'correct' else q.answer_key end)
  into v_total, v_correct
  from public.csp_academy_questions q
  where q.course_id = v_course.id
    and (p_answers ? q.id::text or p_answers ? q.position::text);

  if v_total = 0 then
    return jsonb_build_object('found', false, 'error', 'academy_questions_not_loaded');
  end if;
  if v_total < 15 then
    return jsonb_build_object('found', false, 'error', 'incomplete_exam_coverage', 'matched', v_total);
  end if;

  v_score := round(100.0 * v_correct / v_total)::integer;
  v_passed := v_score >= v_course.pass_score;

  insert into public.csp_academy_attempts (partner_id, course_id, score, passed)
  values (v_partner.id, v_course.id, v_score, v_passed)
  returning id into v_attempt_id;

  if v_passed and v_course.product_id is not null
     and v_partner.status in ('approved','active','certified') then
    insert into public.csp_product_certifications (partner_id, product_id, status, score, passed_at)
    values (v_partner.id, v_course.product_id, 'passed', v_score, now())
    on conflict (partner_id, product_id) do update
      set status = 'passed', score = excluded.score, passed_at = now()
      where public.csp_product_certifications.status <> 'revoked'
    returning status into v_cert_status;
  end if;

  perform public._csp_audit(v_uid, 'partner', 'academy_attempt_recorded',
    'csp_academy_attempts', v_attempt_id,
    jsonb_build_object(
      'partner_id', v_partner.id, 'course_id', v_course.id,
      'score', v_score, 'passed', v_passed,
      'client_score_pct', p_score_pct, 'client_passed', p_passed,
      'certification_status', v_cert_status,
      'scored_questions', v_total));

  return jsonb_build_object(
    'found', true, 'attempt_id', v_attempt_id,
    'score_pct', v_score, 'passed', v_passed, 'pass_score', v_course.pass_score,
    'certification_status', v_cert_status,
    'scored_questions', v_total
  );
end;
$$;

drop function if exists public._aac_is_seed_path_key(text);
drop function if exists public._aac_is_seed_course_key(text);
drop function if exists public._aac_is_seed_event_title(text);
drop function if exists public._aac_is_seed_badge_title(text);
drop function if exists public._aac_is_seed_recommendation_title(text);
drop function if exists public._aac_is_seed_community_title(text);

grant execute on function public.csp_list_eligible_academy_courses(text) to authenticated;
grant execute on function public.csp_begin_academy_exam_session(uuid, text, text, integer) to authenticated;
grant execute on function public.csp_get_academy_exam_session_for_auth(uuid) to authenticated, service_role;
grant execute on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) to authenticated;
