-- ROLLBACK for Academy Studio CSP catalog adoption V1.1.
-- Same nondestructive restore as V1. Safe if V1.1 never inserted Studio rows.
-- Nondestructive: keeps Core question ids, answer keys, attempts, certificates,
-- and enriched question translations. Archives adopted Studio courses.
-- Restores exam-rules seller-catalog sync and the previous center/copy/participants functions.
-- Apply only after exam-rules pack is present.

update public.academy_studio_courses
   set status = 'archived',
       updated_at = now()
 where csp_issuer_kind = 'platform'
   and csp_course_key in ('kompis_web_v1', 'kompis_bedrift_v1', 'sales_partner_v1');

update public.academy_studio_courses
   set status = 'published',
       updated_at = now()
 where title = 'Growth Partner Onboarding'
   and csp_course_id is null;

update public.academy_studio_courses
   set status = 'draft',
       updated_at = now()
 where title = 'Shopify Installation Training'
   and csp_course_id is null;

CREATE OR REPLACE FUNCTION public._csp_copy_studio_questions_to_core(p_studio_course_id uuid, p_csp_course_id uuid, p_locale text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_count integer := 0;
  r record;
  v_options jsonb;
  v_correct text;
  v_idx integer;
  v_letter text;
  v_opt text;
begin
  delete from public.csp_academy_questions where course_id = p_csp_course_id;

  for r in
    select q.prompt, q.options, q.correct_answer,
           row_number() over (order by q.id) as position
    from public.academy_studio_questions q
    where q.course_id = p_studio_course_id
  loop
    v_options := '{}'::jsonb;
    v_correct := null;
    v_idx := 0;
    if jsonb_typeof(r.options) = 'array' then
      for v_opt in
        select case
          when jsonb_typeof(opt) = 'string' then opt #>> '{}'
          when jsonb_typeof(opt) = 'object' then coalesce(opt ->> 'text', opt ->> 'label', opt ->> 'option', '')
          else ''
        end
        from jsonb_array_elements(r.options) as opt
      loop
        if length(btrim(coalesce(v_opt, ''))) = 0 then
          continue;
        end if;
        v_idx := v_idx + 1;
        if v_idx > 4 then
          exit;
        end if;
        v_letter := chr(96 + v_idx);
        v_options := v_options || jsonb_build_object(v_letter, v_opt);
        if lower(btrim(coalesce(r.correct_answer, ''))) = lower(btrim(v_opt))
           or lower(btrim(coalesce(r.correct_answer, ''))) = v_letter then
          v_correct := v_letter;
        end if;
      end loop;
    end if;

    if v_correct is null or v_idx < 2 or length(btrim(coalesce(r.prompt, ''))) = 0 then
      continue;
    end if;

    insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
    values (
      p_csp_course_id,
      r.position,
      jsonb_build_object(
        'locales', jsonb_build_object(
          v_locale, jsonb_build_object('prompt', r.prompt, 'options', v_options),
          'en', jsonb_build_object('prompt', r.prompt, 'options', v_options)
        )
      ),
      to_jsonb(v_correct)
    );
    v_count := v_count + 1;
  end loop;

  update public.csp_academy_courses
    set exam_question_count = v_count
  where id = p_csp_course_id;

  return v_count;
end;
$function$;

create or replace function public.csp_sync_academy_studio_to_seller_catalog(
  p_studio_course_id uuid,
  p_course_key text default null,
  p_product_key text default null,
  p_issuer_kind text default 'platform',
  p_issuer_organization_id uuid default null,
  p_audience text default null,
  p_locale text default 'en',
  p_published boolean default true
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_studio public.academy_studio_courses%rowtype;
  v_issuer text := lower(btrim(coalesce(p_issuer_kind, 'platform')));
  v_audience text;
  v_course_key text;
  v_product_id uuid;
  v_product_key text;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_org public.organizations%rowtype;
  v_row public.csp_academy_courses%rowtype;
  v_platform_name text := 'Aipify Group AS';
  v_title_blocks jsonb;
  v_summary_blocks jsonb;
  v_pass integer;
  v_is_platform boolean := false;
  v_is_org_admin boolean := false;
  v_currency text;
  v_copied integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_studio_course_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_studio_course');
  end if;
  if v_issuer not in ('platform', 'company') then
    return jsonb_build_object('ok', false, 'error', 'invalid_issuer_kind');
  end if;

  select * into v_studio from public.academy_studio_courses where id = p_studio_course_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'studio_course_not_found');
  end if;

  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;

  if v_issuer = 'platform' then
    if not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_platform');
    end if;
    v_audience := coalesce(nullif(btrim(p_audience), ''), 'aipify_sellers');
    if v_audience not in ('aipify_sellers', 'both') then
      return jsonb_build_object('ok', false, 'error', 'invalid_audience');
    end if;
  else
    if p_issuer_organization_id is null then
      return jsonb_build_object('ok', false, 'error', 'issuer_organization_required');
    end if;
    select * into v_org from public.organizations where id = p_issuer_organization_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'organization_not_found');
    end if;
    if coalesce(v_org.name, '') = '' or v_org.name = v_platform_name then
      return jsonb_build_object('ok', false, 'error', 'invalid_company_issuer');
    end if;

    select exists (
      select 1
      from public.users u
      join public.organization_users ou on ou.user_id = u.id
      where u.auth_user_id = v_uid
        and ou.organization_id = p_issuer_organization_id
        and ou.status = 'active'
        and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) or exists (
      select 1
      from public.users u
      join public.customers c on c.company_id = u.company_id
      where u.auth_user_id = v_uid
        and c.id = p_issuer_organization_id
        and lower(u.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) into v_is_org_admin;

    if not v_is_org_admin and not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_company');
    end if;

    v_audience := coalesce(nullif(btrim(p_audience), ''), 'company_sellers');
    if v_audience not in ('company_sellers', 'both') then
      return jsonb_build_object('ok', false, 'error', 'invalid_audience');
    end if;
  end if;

  v_course_key := nullif(btrim(coalesce(p_course_key, v_studio.csp_course_key, '')), '');
  if v_course_key is null then
    v_course_key := 'studio_' || replace(p_studio_course_id::text, '-', '');
  end if;
  if length(v_course_key) < 3 or length(v_course_key) > 120 then
    return jsonb_build_object('ok', false, 'error', 'invalid_course_key');
  end if;

  v_product_key := nullif(btrim(coalesce(p_product_key, v_studio.csp_product_key, '')), '');
  if v_issuer = 'platform' and v_product_key is not null then
    select id into v_product_id
    from public.csp_sales_products
    where product_key = v_product_key
    limit 1;
  end if;

  if v_issuer = 'company' then
    -- Never bind a company course to an Aipify platform product key.
    v_product_key := public._csp_normalize_academy_product_key(
      coalesce(v_product_key, 'c_' || left(replace(p_studio_course_id::text, '-', ''), 16))
    );
    v_product_id := null;
    if v_product_key is not null then
      v_currency := public._csp_company_academy_currency(p_issuer_organization_id);
      if v_currency is not null then
        insert into public.csp_sales_products (
          product_key, fixed_commission_amount, currency, published
        ) values (
          v_product_key, 0, v_currency, false
        )
        on conflict (product_key) do update
          set published = false
          where public.csp_sales_products.published = false
        returning id into v_product_id;
        if v_product_id is null then
          select id into v_product_id
          from public.csp_sales_products
          where product_key = v_product_key
            and published = false
          limit 1;
        end if;
      end if;
    end if;
  end if;

  if v_studio.passing_threshold is null
     or v_studio.passing_threshold < 0
     or v_studio.passing_threshold > 100 then
    return jsonb_build_object('ok', false, 'error', 'pass_mark_invalid');
  end if;
  v_pass := v_studio.passing_threshold;
  v_title_blocks := jsonb_build_object(v_locale, v_studio.title, 'en', v_studio.title);
  v_summary_blocks := jsonb_build_object(
    v_locale, coalesce(nullif(btrim(v_studio.description), ''), v_studio.objective, ''),
    'en', coalesce(nullif(btrim(v_studio.description), ''), v_studio.objective, '')
  );

  insert into public.csp_academy_courses as c (
    product_id, course_key, published, pass_score,
    issuer_kind, issuer_organization_id, audience,
    title_blocks, summary_blocks, chapter_count, exam_question_count
  ) values (
    v_product_id, v_course_key, coalesce(p_published, true), v_pass,
    v_issuer,
    case when v_issuer = 'company' then p_issuer_organization_id else null end,
    v_audience,
    v_title_blocks, v_summary_blocks,
    coalesce((select count(*)::int from public.academy_studio_modules m where m.course_id = v_studio.id), 0),
    case
      when coalesce(v_studio.exam_question_count, 0) > 0 then v_studio.exam_question_count
      else coalesce((select count(*)::int from public.academy_studio_questions q where q.course_id = v_studio.id), 0)
    end
  )
  on conflict (course_key) do update set
    product_id = excluded.product_id,
    published = excluded.published,
    pass_score = excluded.pass_score,
    issuer_kind = excluded.issuer_kind,
    issuer_organization_id = excluded.issuer_organization_id,
    audience = excluded.audience,
    title_blocks = excluded.title_blocks,
    summary_blocks = excluded.summary_blocks,
    chapter_count = excluded.chapter_count,
    exam_question_count = excluded.exam_question_count
  returning * into v_row;

  if v_issuer = 'company' then
    v_copied := public._csp_copy_studio_questions_to_core(v_studio.id, v_row.id, v_locale);
  end if;

  update public.academy_studio_courses set
    status = case when coalesce(p_published, true) then 'published' else status end,
    published_at = case when coalesce(p_published, true) then coalesce(published_at, now()) else published_at end,
    workflow_step = case when coalesce(p_published, true) then 'publish_certification' else workflow_step end,
    csp_course_id = v_row.id,
    csp_course_key = v_row.course_key,
    csp_product_key = coalesce(v_product_key, csp_product_key),
    csp_issuer_kind = v_issuer,
    csp_issuer_organization_id = case when v_issuer = 'company' then p_issuer_organization_id else null end,
    updated_at = now()
  where id = v_studio.id;

  perform public._ast284_log_audit(
    v_studio.id,
    case when coalesce(p_published, true) then 'course_published' else 'course_synced' end,
    format('Seller catalog sync: %s (%s)', v_row.course_key, v_issuer),
    jsonb_build_object(
      'csp_course_id', v_row.id,
      'course_key', v_row.course_key,
      'issuer_kind', v_issuer,
      'published', v_row.published,
      'questions_copied', v_copied
    )
  );

  return jsonb_build_object(
    'ok', true,
    'csp_course_id', v_row.id,
    'course_key', v_row.course_key,
    'product_key', v_product_key,
    'published', v_row.published,
    'issuer_kind', v_row.issuer_kind,
    'issuer_organization_id', v_row.issuer_organization_id,
    'audience', v_row.audience,
    'questions_copied', v_copied,
    'product_mapped', v_row.product_id is not null
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.get_academy_studio_center(p_surface text DEFAULT 'platform'::text)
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
    if auth.uid() is null then
      return jsonb_build_object('has_access', false, 'surface', 'partner');
    end if;
    if not (
      public._academy_studio_user_aipify_seller(auth.uid())
      or public._academy_studio_user_company_seller(auth.uid(), null)
    ) then
      return jsonb_build_object('has_access', false, 'surface', 'partner');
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
      and public._academy_studio_user_may_access(c.id, auth.uid());
  elsif p_surface = 'app' then
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
      and c.csp_issuer_kind = 'company'
      and public._academy_studio_caller_is_company_admin(c.csp_issuer_organization_id);
  else
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
    limit 25;
  end if;

  if p_surface in ('partner', 'app') then
    v_overview := jsonb_build_object(
      'active_courses', (
        select count(*)::int
        from jsonb_array_elements(coalesce(v_courses, '[]'::jsonb)) c
        where c->>'status' = 'published'
      ),
      'certified_users', 0,
      'expiring_certifications', 0,
      'completion_rate', 0,
      'courses_requiring_review', (
        select count(*)::int
        from jsonb_array_elements(coalesce(v_courses, '[]'::jsonb)) c
        where c->>'status' = 'draft'
      ),
      'recommended_improvements', 0
    );
    v_analytics := jsonb_build_object(
      'completion_rate', 0,
      'pass_rate', 0,
      'average_score', 0,
      'module_drop_off_rate', 0,
      'most_difficult_questions', '[]'::jsonb,
      'retraining_opportunities', 0
    );
    v_recommendations := '[]'::jsonb;
    v_audit := '[]'::jsonb;
  else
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
  end if;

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
    'recommendations', coalesce(v_recommendations, '[]'::jsonb),
    'audit', coalesce(v_audit, '[]'::jsonb),
    'workflow', v_workflow,
    'default_passing_threshold', 75,
    'principle', v_principle,
    'supported_languages', '[]'::jsonb,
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

CREATE OR REPLACE FUNCTION public.list_academy_studio_participants(p_surface text DEFAULT 'platform'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_rows jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('participants', '[]'::jsonb);
  end if;
  perform public._ast284_require_studio_write();

  if p_surface in ('platform', 'super') then
    if p_surface = 'super' then
      perform public._ast284_require_super_admin();
    else
      perform public._ast284_require_platform_admin();
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      raise exception 'Not authorized';
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'course_id', c.id,
    'course_title', c.title,
    'user_id', p.user_id,
    'learner_name', coalesce(nullif(btrim(u.full_name), ''), 'Learner'),
    'status', p.status,
    'progress_pct', p.progress_pct,
    'last_module_order', p.last_module_order,
    'updated_at', p.updated_at
  ) order by c.title, p.updated_at desc), '[]'::jsonb)
  into v_rows
  from public.academy_studio_course_progress p
  join public.academy_studio_courses c on c.id = p.course_id
  left join lateral (
    select full_name
    from public.users
    where auth_user_id = p.user_id or id = p.user_id
    limit 1
  ) u on true
  where (
    p_surface in ('platform', 'super')
    or (
      c.csp_issuer_kind = 'company'
      and public._academy_studio_caller_is_company_admin(c.csp_issuer_organization_id)
    )
  );

  return jsonb_build_object('participants', coalesce(v_rows, '[]'::jsonb));
end;
$function$;


revoke all on function public._csp_copy_studio_questions_to_core(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean) from public, anon;
grant execute on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean) to authenticated;
revoke all on function public.get_academy_studio_center(text) from public, anon;
grant execute on function public.get_academy_studio_center(text) to authenticated;
revoke all on function public.list_academy_studio_participants(text) from public, anon;
grant execute on function public.list_academy_studio_participants(text) to authenticated;

drop function if exists public.upsert_academy_studio_question(uuid, text, jsonb, text, uuid, jsonb);
drop function if exists public.delete_academy_studio_question(uuid);

create or replace function public._ast284_build_course_row(p_course public.academy_studio_courses)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_modules jsonb; v_questions jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'module_order', m.module_order, 'module_type', m.module_type,
    'title', m.title, 'content', m.content, 'estimated_minutes', m.estimated_minutes
  ) order by m.module_order), '[]'::jsonb)
  into v_modules from public.academy_studio_modules m where m.course_id = p_course.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'question_type', q.question_type, 'prompt', q.prompt,
    'options', q.options, 'difficulty_score', q.difficulty_score
  )), '[]'::jsonb)
  into v_questions from public.academy_studio_questions q where q.course_id = p_course.id;

  return jsonb_build_object(
    'id', p_course.id, 'title', p_course.title, 'description', p_course.description,
    'audience', p_course.audience, 'difficulty', p_course.difficulty, 'language', p_course.language,
    'estimated_duration_minutes', p_course.estimated_duration_minutes,
    'certification_required', p_course.certification_required,
    'renewal_period_days', p_course.renewal_period_days,
    'passing_threshold', p_course.passing_threshold,
    'exam_question_count', p_course.exam_question_count,
    'csp_product_key', p_course.csp_product_key,
    'status', p_course.status,
    'workflow_step', p_course.workflow_step, 'objective', p_course.objective,
    'outline', p_course.outline, 'content_types', p_course.content_types,
    'ai_generation_notes', p_course.ai_generation_notes,
    'video_production_meta', p_course.video_production_meta,
    'published_at', p_course.published_at,
    'modules', v_modules, 'questions', v_questions,
    'created_at', p_course.created_at, 'updated_at', p_course.updated_at
  );
end; $$;
