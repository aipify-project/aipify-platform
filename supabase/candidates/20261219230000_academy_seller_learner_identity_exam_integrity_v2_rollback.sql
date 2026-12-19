-- ROLLBACK for Academy V4 Staging follow-up.
-- Staging pre-apply baseline is V3 seed-stop with null readiness. This rollback
-- restores that failing V3 metrics body and the live partner_not_found exam gates.
-- Do not use this rollback on Production. Production never received V3, and this
-- file would install null readiness there.
-- Leaves additive learner_auth_user_id and issued_positions columns.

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

create or replace function public.csp_list_eligible_academy_courses(p_locale text default 'en')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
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

create or replace function public.csp_begin_academy_exam_session(
  p_course_id uuid,
  p_product_key text,
  p_mode text,
  p_ttl_seconds integer default 14400
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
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

create or replace function public.csp_get_academy_exam_session_for_auth(
  p_auth_user_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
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

create or replace function public.csp_record_academy_attempt(
  p_course_id uuid,
  p_score_pct numeric,
  p_passed boolean,
  p_answers jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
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

  select count(*) into v_submitted
  from jsonb_object_keys(p_answers) k
  where k ~ '^[0-9]+$' or k ~ '^[0-9a-f-]{36}$';

  if v_submitted < 15 or v_submitted > 25 then
    return jsonb_build_object('found', false, 'error', 'invalid_exam_size', 'submitted', v_submitted);
  end if;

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

drop function if exists public.csp_get_academy_exam_session_questions(text);
drop function if exists public._csp_academy_training_identity();
drop function if exists public._csp_academy_issued_question_count(public.csp_academy_courses, text, integer);
drop function if exists public._csp_academy_course_product_key(public.csp_academy_courses);
drop function if exists public._csp_caller_authorized_for_org(uuid);
drop function if exists public._csp_academy_status_training(text);
drop function if exists public._csp_academy_status_blocked(text);
