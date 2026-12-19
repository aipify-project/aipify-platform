-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Purpose: stop Academy demo seeds, bind progress by course_id, add Studio
-- categories, distribute published Studio courses to eligible APP learners,
-- persist Studio enroll/progress, and fan out one internal publish notice.
-- Does not delete existing seed rows, progress, certificates, or seller status.
-- Does not reapply company issuer/questions SQL.

create or replace function public._aac_is_seed_path_key(p_key text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_key, '') in (
    'getting_started', 'support_ai_basics', 'knowledge_centers',
    'governance_fundamentals', 'aipify_administrator', 'governance_specialist',
    'support_operations', 'partner_implementation', 'partner_commercial',
    'executive_ai_strategy', 'executive_governance'
  );
$$;

create or replace function public._aac_is_seed_course_key(p_key text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_key, '') in (
    'welcome', 'core_concepts', 'hands_on', 'daily_tip_actions',
    'daily_tip_briefing', 'refresher_governance'
  ) or coalesce(p_key, '') like 'support_%';
$$;

create or replace function public._aac_is_seed_event_title(p_title text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_title, '') in (
    'Academy Live: Governance Best Practices',
    'March Learning Campaign',
    'Feature Update: Strategic Intelligence'
  );
$$;

create or replace function public._aac_is_seed_badge_title(p_title text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_title, '') in (
    'Aipify Foundations Complete',
    'First Course Milestone',
    'Support AI Basics'
  );
$$;

create or replace function public._aac_is_seed_recommendation_title(p_title text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_title, '') in (
    'Recommended: Hands-On Tutorial',
    'Complete Governance Fundamentals',
    'Partner Implementation Methodology'
  );
$$;

create or replace function public._aac_is_seed_community_title(p_title text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_title, '') in (
    'Community: Workflow Optimization Tips',
    'Expert Webinar: Enterprise Deployment',
    'Best Practice: Knowledge Center Structure'
  );
$$;

create or replace function public._ast284_seed_if_empty()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  return;
end;
$$;

create or replace function public._aac_org_metrics(p_tenant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total int;
  v_completed int;
  v_in_progress int;
  v_participation numeric;
begin
  select count(*),
         count(*) filter (where cp.status = 'completed'),
         count(*) filter (where cp.status = 'in_progress')
    into v_total, v_completed, v_in_progress
  from public.academy_course_progress cp
  join public.academy_courses c on c.id = cp.course_id
  where cp.tenant_id = p_tenant_id
    and not public._aac_is_seed_course_key(c.course_key);

  v_participation := case
    when v_total = 0 then 0
    else round(100.0 * (v_completed + v_in_progress) / greatest(v_total, 1), 1)
  end;

  delete from public.academy_organizational_reports where tenant_id = p_tenant_id;
  insert into public.academy_organizational_reports (tenant_id, report_type, title, summary, metrics)
  values
    (p_tenant_id, 'participation', 'Learning Participation', 'Team engagement with Academy content.',
      jsonb_build_object('participation_pct', v_participation, 'active_learners', v_in_progress + v_completed)),
    (p_tenant_id, 'completion', 'Completion Rates', 'Course completion across the organization.',
      jsonb_build_object(
        'completed', v_completed,
        'in_progress', v_in_progress,
        'completion_rate_pct', case when v_total = 0 then 0 else round(100.0 * v_completed / v_total, 1) end
      ));

  return jsonb_build_object(
    'participation_pct', v_participation,
    'completion_rate_pct', case when v_total = 0 then 0 else round(100.0 * v_completed / v_total, 1) end,
    'courses_completed', v_completed,
    'courses_in_progress', v_in_progress,
    'readiness_score', null,
    'certification_progress_pct', null
  );
end;
$$;

create or replace function public.generate_academy_briefing()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_metrics jsonb;
  v_id uuid;
  v_summary text;
begin
  v_tenant_id := public._aac_require_tenant();
  perform public._aac_ensure_settings(v_tenant_id);
  v_metrics := public._aac_org_metrics(v_tenant_id);
  perform public._aac_trust_explanation(v_tenant_id, (v_metrics->>'readiness_score')::numeric);

  v_summary := (v_metrics->>'courses_completed') || ' courses completed, ' ||
    (v_metrics->>'courses_in_progress') || ' in progress';

  insert into public.academy_briefings (tenant_id, summary, content)
  values (v_tenant_id, v_summary, v_metrics) returning id into v_id;

  perform public._aac_log_audit(v_tenant_id, 'briefing_generated', v_summary, 'executive_briefing',
    jsonb_build_object('briefing_id', v_id));

  return jsonb_build_object('briefing_id', v_id, 'summary', v_summary);
end;
$$;

create or replace function public.get_academy_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_settings public.academy_settings;
  v_metrics jsonb;
  v_user_id uuid;
begin
  v_tenant_id := public._aac_require_tenant();
  v_user_id := public._aac_auth_user_id();
  v_settings := public._aac_ensure_settings(v_tenant_id);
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
      from public.academy_learning_paths lp
      where lp.tenant_id = v_tenant_id
        and lp.status = 'active'
        and not public._aac_is_seed_path_key(lp.path_key)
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
      where c.tenant_id = v_tenant_id
        and c.status = 'active'
        and not public._aac_is_seed_course_key(c.course_key)
    ), '[]'::jsonb),
    'course_progress', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cp.id, 'course_id', cp.course_id, 'course_title', c.title, 'status', cp.status,
        'progress_pct', cp.progress_pct, 'completed_at', cp.completed_at
      ) order by cp.progress_pct desc)
      from public.academy_course_progress cp
      join public.academy_courses c on c.id = cp.course_id
      where cp.tenant_id = v_tenant_id
        and (cp.user_id = v_user_id or cp.user_id is null)
        and not public._aac_is_seed_course_key(c.course_key)
    ), '[]'::jsonb),
    'digital_badges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'title', b.title, 'badge_type', b.badge_type, 'earned_at', b.earned_at
      ) order by b.earned_at desc)
      from public.academy_digital_badges b
      where b.tenant_id = v_tenant_id
        and (b.user_id = v_user_id or b.user_id is null)
        and not public._aac_is_seed_badge_title(b.title)
    ), '[]'::jsonb),
    'recommendations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'title', r.title, 'description', r.description,
        'reason', r.reason, 'priority', r.priority, 'target_role', r.target_role, 'status', r.status
      ) order by case r.priority when 'high' then 1 when 'medium' then 2 else 3 end)
      from public.academy_learning_recommendations r
      where r.tenant_id = v_tenant_id
        and r.status = 'open'
        and not public._aac_is_seed_recommendation_title(r.title)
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
      from public.academy_events e
      where e.tenant_id = v_tenant_id
        and e.status = 'scheduled'
        and not public._aac_is_seed_event_title(e.title)
    ), '[]'::jsonb),
    'community_resources', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', cr.id, 'title', cr.title, 'description', cr.description,
        'resource_type', cr.resource_type, 'status', cr.status
      ))
      from public.academy_community_resources cr
      where cr.tenant_id = v_tenant_id
        and cr.status = 'published'
        and not public._aac_is_seed_community_title(cr.title)
    ), '[]'::jsonb),
    'role_based_learning', '[]'::jsonb,
    'continuous_learning', '[]'::jsonb,
    'ai_learning_assistant', jsonb_build_object(
      'capabilities', jsonb_build_array(
        'Answer learning questions', 'Recommend resources',
        'Explain concepts', 'Suggest next learning steps'
      ),
      'note', 'Educational support through Aipify — integrated with Knowledge Center.'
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
end;
$$;

create table if not exists public.academy_studio_categories (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('platform', 'company')),
  organization_id uuid,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists academy_studio_categories_scope_title_uidx
  on public.academy_studio_categories (
    scope,
    coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(btrim(title))
  )
  where status = 'active';

alter table public.academy_studio_courses
  add column if not exists category_id uuid references public.academy_studio_categories (id);

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_audience_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_audience_check
  check (
    audience in (
      'growth_partners', 'customers', 'enterprise_administrators',
      'internal_employees', 'support_teams', 'growth_partner_managers', 'both'
    )
  );

create table if not exists public.academy_studio_course_progress (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_studio_courses (id) on delete cascade,
  user_id uuid not null,
  status text not null default 'in_progress' check (status in ('enrolled', 'in_progress', 'completed')),
  progress_pct integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  unique (course_id, user_id)
);

alter table public.academy_studio_categories enable row level security;
alter table public.academy_studio_course_progress enable row level security;
revoke all on public.academy_studio_categories from public, anon, authenticated;
revoke all on public.academy_studio_course_progress from public, anon, authenticated;

create or replace function public._academy_v2_caller_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  begin
    v_org := public._app_active_organization_id_for_auth();
  exception when others then
    v_org := null;
  end;
  if v_org is not null then
    return v_org;
  end if;
  begin
    v_org := public._presence_tenant_for_auth();
  exception when others then
    v_org := null;
  end;
  return v_org;
end;
$$;

create or replace function public.list_academy_studio_categories(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_rows jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('categories', '[]'::jsonb);
  end if;

  if p_surface in ('platform', 'super') then
    if p_surface = 'super' then
      perform public._ast284_require_super_admin();
    else
      perform public._ast284_require_platform_admin();
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description, 'sort_order', c.sort_order
    ) order by c.sort_order, c.title), '[]'::jsonb)
    into v_rows
    from public.academy_studio_categories c
    where c.scope = 'platform' and c.status = 'active';
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      return jsonb_build_object('categories', '[]'::jsonb);
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description, 'sort_order', c.sort_order
    ) order by c.sort_order, c.title), '[]'::jsonb)
    into v_rows
    from public.academy_studio_categories c
    where c.scope = 'company'
      and c.organization_id = v_org
      and c.status = 'active';
  end if;

  return jsonb_build_object('categories', coalesce(v_rows, '[]'::jsonb));
end;
$$;

create or replace function public.upsert_academy_studio_category(
  p_surface text,
  p_title text,
  p_description text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  if v_title = '' then
    return jsonb_build_object('ok', false, 'error', 'title_required');
  end if;

  perform public._ast284_require_studio_write();

  if p_surface in ('platform', 'super') then
    select id into v_id
    from public.academy_studio_categories
    where scope = 'platform'
      and organization_id is null
      and lower(btrim(title)) = lower(v_title)
      and status = 'active'
    limit 1;
    if v_id is null then
      insert into public.academy_studio_categories (scope, organization_id, title, description)
      values ('platform', null, v_title, coalesce(p_description, ''))
      returning id into v_id;
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      raise exception 'Not authorized';
    end if;
    select id into v_id
    from public.academy_studio_categories
    where scope = 'company'
      and organization_id = v_org
      and lower(btrim(title)) = lower(v_title)
      and status = 'active'
    limit 1;
    if v_id is null then
      insert into public.academy_studio_categories (scope, organization_id, title, description)
      values ('company', v_org, v_title, coalesce(p_description, ''))
      returning id into v_id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'title', v_title);
end;
$$;

create or replace function public.assign_academy_studio_course_category(
  p_course_id uuid,
  p_category_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_category public.academy_studio_categories;
  v_org uuid;
  v_is_platform boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._ast284_require_studio_write();
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  select * into v_category from public.academy_studio_categories where id = p_category_id and status = 'active';
  if v_course.id is null or v_category.id is null then
    return jsonb_build_object('ok', false, 'error', 'category_unavailable');
  end if;
  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;
  if v_is_platform then
    if v_category.scope <> 'platform' then
      return jsonb_build_object('ok', false, 'error', 'category_scope_mismatch');
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null
       or v_course.csp_issuer_kind is distinct from 'company'
       or v_course.csp_issuer_organization_id is distinct from v_org
       or v_category.scope <> 'company'
       or v_category.organization_id is distinct from v_org then
      raise exception 'Not authorized';
    end if;
  end if;
  update public.academy_studio_courses
  set category_id = p_category_id, updated_at = now()
  where id = p_course_id;
  return jsonb_build_object('ok', true, 'course_id', p_course_id, 'category_id', p_category_id);
end;
$$;

create or replace function public.list_academy_learner_studio_courses()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_rows jsonb;
begin
  if v_user is null then
    return jsonb_build_object('courses', '[]'::jsonb);
  end if;
  v_org := public._academy_v2_caller_organization_id();

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'course_key', c.id::text,
    'title', c.title,
    'description', c.description,
    'estimated_duration_minutes', c.estimated_duration_minutes,
    'audience', c.audience,
    'certification_required', c.certification_required,
    'category_id', c.category_id,
    'category_title', cat.title,
    'issuer_kind', coalesce(c.csp_issuer_kind, 'platform'),
    'issuer_name', case
      when c.csp_issuer_kind = 'company' then coalesce(
        org.name,
        (
          select co.name
          from public.customers cu
          join public.companies co on co.id = cu.company_id
          where cu.id = c.csp_issuer_organization_id
          limit 1
        )
      )
      else 'Aipify'
    end,
    'progress', case when p.id is null then null else jsonb_build_object(
      'id', p.id, 'status', p.status, 'progress_pct', p.progress_pct, 'completed_at', p.completed_at
    ) end,
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'title', m.title, 'module_order', m.module_order
      ) order by m.module_order)
      from public.academy_studio_modules m
      where m.course_id = c.id
    ), '[]'::jsonb)
  ) order by c.updated_at desc), '[]'::jsonb)
  into v_rows
  from public.academy_studio_courses c
  left join public.academy_studio_categories cat on cat.id = c.category_id
  left join public.organizations org on org.id = c.csp_issuer_organization_id
  left join public.academy_studio_course_progress p
    on p.course_id = c.id and p.user_id = v_user
  where c.status = 'published'
    and c.title not in ('Growth Partner Onboarding', 'Shopify Installation Training')
    and (
      (
        coalesce(c.csp_issuer_kind, 'platform') = 'platform'
        and c.audience in (
          'customers', 'enterprise_administrators', 'internal_employees', 'support_teams', 'both'
        )
      )
      or (
        c.csp_issuer_kind = 'company'
        and c.audience in ('customers', 'internal_employees', 'both', 'growth_partners')
        and (
          (v_org is not null and c.csp_issuer_organization_id = v_org)
          or exists (
            select 1
            from public.users u
            join public.organization_users ou on ou.user_id = u.id
            where u.auth_user_id = v_user
              and ou.status = 'active'
              and ou.organization_id = c.csp_issuer_organization_id
          )
          or exists (
            select 1
            from public.users u
            join public.customers cu on cu.company_id = u.company_id
            where u.auth_user_id = v_user
              and cu.id = c.csp_issuer_organization_id
          )
        )
      )
    );

  return jsonb_build_object('courses', coalesce(v_rows, '[]'::jsonb));
end;
$$;

create or replace function public.enroll_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_course public.academy_studio_courses;
begin
  if v_user is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null or v_course.status <> 'published' then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  v_org := public._academy_v2_caller_organization_id();
  if coalesce(v_course.csp_issuer_kind, 'platform') = 'platform'
     and v_course.audience not in (
       'customers', 'enterprise_administrators', 'internal_employees', 'support_teams', 'both'
     ) then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  if coalesce(v_course.csp_issuer_kind, 'platform') = 'company' then
    if not (
      (v_org is not null and v_course.csp_issuer_organization_id = v_org)
      or exists (
        select 1
        from public.users u
        join public.organization_users ou on ou.user_id = u.id
        where u.auth_user_id = v_user
          and ou.status = 'active'
          and ou.organization_id = v_course.csp_issuer_organization_id
      )
      or exists (
        select 1
        from public.users u
        join public.customers cu on cu.company_id = u.company_id
        where u.auth_user_id = v_user
          and cu.id = v_course.csp_issuer_organization_id
      )
    ) then
      return jsonb_build_object('error', 'course_unavailable');
    end if;
  end if;

  insert into public.academy_studio_course_progress (course_id, user_id, status, progress_pct, started_at)
  values (p_course_id, v_user, 'in_progress', 5, now())
  on conflict (course_id, user_id) do update
    set status = case
      when public.academy_studio_course_progress.status = 'completed' then 'completed'
      else 'in_progress'
    end,
    started_at = coalesce(public.academy_studio_course_progress.started_at, now());

  return jsonb_build_object('status', 'in_progress', 'course_id', p_course_id);
end;
$$;

create or replace function public.complete_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_course public.academy_studio_courses;
begin
  if v_user is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  if v_course.status <> 'published' then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  if v_course.certification_required then
    return jsonb_build_object('error', 'assessment_required');
  end if;

  update public.academy_studio_course_progress
  set status = 'completed', progress_pct = 100, completed_at = now()
  where course_id = p_course_id and user_id = v_user;

  if not found then
    return jsonb_build_object('error', 'not_enrolled');
  end if;

  return jsonb_build_object('status', 'completed', 'course_id', p_course_id);
end;
$$;

create or replace function public.notify_academy_course_published(
  p_course_id uuid,
  p_course_title text,
  p_issuer_kind text,
  p_action_href text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_count integer := 0;
  v_key text;
  v_title text;
  v_body text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null or v_course.status <> 'published' then
    return jsonb_build_object('ok', false, 'error', 'not_published');
  end if;

  v_key := 'academy_course_published:' || coalesce(p_issuer_kind, 'platform') || ':' || p_course_id::text;
  v_title := case
    when coalesce(p_issuer_kind, 'platform') = 'company' then 'New course from your company'
    else 'New course in Aipify Academy'
  end;
  v_body := case
    when coalesce(p_issuer_kind, 'platform') = 'company' then
      'Your company published ' || coalesce(nullif(btrim(p_course_title), ''), v_course.title) ||
      '. You will find it in Academy.'
    else
      'We added a new course: ' || coalesce(nullif(btrim(p_course_title), ''), v_course.title) ||
      '. Learn something new when it suits you.'
  end;

  insert into public.presence_notifications (
    tenant_id, surface, event_type, level, title, body,
    status, channels, actions, action_href, metadata, delivered_at
  )
  select
    cu.id,
    'customer',
    'academy_course_published',
    'informational',
    v_title,
    v_body,
    'delivered',
    '["in_app"]'::jsonb,
    jsonb_build_array(jsonb_build_object('label', 'Open course', 'href', p_action_href)),
    p_action_href,
    jsonb_build_object('course_id', p_course_id, 'issuer_kind', coalesce(p_issuer_kind, 'platform'), 'idempotency_key', v_key),
    now()
  from public.customers cu
  left join public.companies co on co.id = cu.company_id
  where coalesce(co.is_platform, false) = false
    and (
      (
        coalesce(p_issuer_kind, 'platform') = 'platform'
        and v_course.audience in (
          'customers', 'enterprise_administrators', 'internal_employees', 'support_teams', 'both'
        )
      )
      or (
        coalesce(p_issuer_kind, 'platform') = 'company'
        and (
          cu.id = v_course.csp_issuer_organization_id
          or cu.company_id = (
            select c2.company_id from public.customers c2 where c2.id = v_course.csp_issuer_organization_id
          )
          or exists (
            select 1 from public.organizations o
            where o.id = v_course.csp_issuer_organization_id
              and o.id = cu.id
          )
          or exists (
            select 1 from public.organizations o
            where o.id = v_course.csp_issuer_organization_id
              and o.id = cu.id
          )
        )
      )
    )
    and not exists (
      select 1
      from public.presence_notifications n
      where n.tenant_id = cu.id
        and n.event_type = 'academy_course_published'
        and n.metadata->>'idempotency_key' = v_key
    );

  get diagnostics v_count = row_count;
  return jsonb_build_object('ok', true, 'recipient_count', v_count);
end;
$$;

revoke all on function public._aac_is_seed_path_key(text) from public, anon;
revoke all on function public._aac_is_seed_course_key(text) from public, anon;
revoke all on function public._aac_is_seed_event_title(text) from public, anon;
revoke all on function public._aac_is_seed_badge_title(text) from public, anon;
revoke all on function public._aac_is_seed_recommendation_title(text) from public, anon;
revoke all on function public._aac_is_seed_community_title(text) from public, anon;
revoke all on function public._academy_v2_caller_organization_id() from public, anon;
revoke all on function public.list_academy_studio_categories(text) from public, anon;
revoke all on function public.upsert_academy_studio_category(text, text, text) from public, anon;
revoke all on function public.assign_academy_studio_course_category(uuid, uuid) from public, anon;
revoke all on function public.list_academy_learner_studio_courses() from public, anon;
revoke all on function public.enroll_academy_studio_course(uuid) from public, anon;
revoke all on function public.complete_academy_studio_course(uuid) from public, anon;
revoke all on function public.notify_academy_course_published(uuid, text, text, text) from public, anon;

grant execute on function public.get_academy_dashboard() to authenticated;
grant execute on function public.generate_academy_briefing() to authenticated;
grant execute on function public.list_academy_studio_categories(text) to authenticated;
grant execute on function public.upsert_academy_studio_category(text, text, text) to authenticated;
grant execute on function public.assign_academy_studio_course_category(uuid, uuid) to authenticated;
grant execute on function public.list_academy_learner_studio_courses() to authenticated;
grant execute on function public.enroll_academy_studio_course(uuid) to authenticated;
grant execute on function public.complete_academy_studio_course(uuid) to authenticated;
grant execute on function public.notify_academy_course_published(uuid, text, text, text) to authenticated;
