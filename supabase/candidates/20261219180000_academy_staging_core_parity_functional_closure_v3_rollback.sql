-- ROLLBACK CANDIDATE for 20261219180000_academy_staging_core_parity_functional_closure_v3.sql
-- Drops V3/V2 Studio learner RPCs and restores Phase 94 seed-on-read plus
-- the live Studio seed function. Leaves additive parity tables, categories,
-- progress history, certificates, and existing Academy records.

drop function if exists public.notify_academy_course_published(uuid, text, text, text);
drop function if exists public.complete_academy_studio_course(uuid);
drop function if exists public.enroll_academy_studio_course(uuid);
drop function if exists public.list_academy_learner_studio_courses();
drop function if exists public.assign_academy_studio_course_category(uuid, uuid);
drop function if exists public.upsert_academy_studio_category(text, text, text);
drop function if exists public.list_academy_studio_categories(text);
drop function if exists public._academy_v2_caller_organization_id();
drop function if exists public._aac_is_seed_path_key(text);
drop function if exists public._aac_is_seed_course_key(text);
drop function if exists public._aac_is_seed_event_title(text);
drop function if exists public._aac_is_seed_badge_title(text);
drop function if exists public._aac_is_seed_recommendation_title(text);
drop function if exists public._aac_is_seed_community_title(text);

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_audience_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_audience_check
  check (
    audience in (
      'growth_partners', 'customers', 'enterprise_administrators',
      'internal_employees', 'support_teams', 'growth_partner_managers'
    )
  );

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_audience_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_audience_check
  check (
    audience in (
      'growth_partners', 'customers', 'enterprise_administrators',
      'internal_employees', 'support_teams', 'growth_partner_managers'
    )
  );

create or replace function public._aac_org_metrics(p_tenant_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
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

create or replace function public.generate_academy_briefing()
returns jsonb language plpgsql security definer set search_path = public as $$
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

create or replace function public.get_academy_dashboard()
returns jsonb language plpgsql security definer set search_path = public as $$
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

create or replace function public._ast284_seed_if_empty()
returns void language plpgsql security definer set search_path = public as $$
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

grant execute on function public.get_academy_dashboard() to authenticated;
grant execute on function public.generate_academy_briefing() to authenticated;


create or replace function public._ast284_seed_if_empty()
returns void
language plpgsql
security definer
set search_path = public
as $function$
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
end;
$function$;
