-- CANDIDATE ONLY — not applied without an exact owner YES naming this pack.
-- AIPIFY_V7_ACADEMY_CONFIGURABLE_EXAM_RULES_ADDENDUM_V1
-- Purpose: allow a configured exam question count and a 0-100 pass mark,
-- including 0, for Platform and company Academy Studio courses, and persist
-- the selected product on draft create and edit.
-- Does NOT seed questions, change prices, issue certificates, or reapply
-- completed V7/CSP packs. Does NOT auto-change live Kompis Web 15-of-25
-- while stored exam_question_count remains 0.

do $preflight$
begin
  if to_regclass('public.academy_studio_courses') is null
     or to_regclass('public.csp_academy_courses') is null
     or to_regclass('public.csp_academy_active_exam_sessions') is null
     or to_regprocedure('public._academy_studio_require_course_write(uuid)') is null
     or to_regprocedure('public._ast284_build_course_row(public.academy_studio_courses)') is null
     or to_regprocedure('public.csp_list_eligible_academy_courses(text)') is null
     or to_regprocedure('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)') is null
     or to_regprocedure('public.csp_sync_academy_studio_to_seller_catalog(uuid,text,text,text,uuid,text,text,boolean)') is null
     or not exists (
       select 1 from pg_attribute
        where attrelid = 'public.academy_studio_courses'::regclass
          and attname = 'csp_product_key' and not attisdropped
     ) then
    raise exception 'academy_exam_rules_preflight_missing_objects' using errcode = 'P0001';
  end if;
end
$preflight$;

do $drop_checks$
declare r record;
begin
  for r in
    select conname
      from pg_constraint
     where conrelid = 'public.academy_studio_courses'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%passing_threshold%'
  loop
    execute format('alter table public.academy_studio_courses drop constraint %I', r.conname);
  end loop;
  for r in
    select conname
      from pg_constraint
     where conrelid = 'public.csp_academy_courses'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%pass_score%'
  loop
    execute format('alter table public.csp_academy_courses drop constraint %I', r.conname);
  end loop;
end
$drop_checks$;

alter table public.academy_studio_courses
  add constraint academy_studio_courses_passing_threshold_range
  check (passing_threshold between 0 and 100);

alter table public.csp_academy_courses
  add constraint csp_academy_courses_pass_score_range
  check (pass_score between 0 and 100);

alter table public.academy_studio_courses
  add column if not exists exam_question_count integer;

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_exam_question_count_positive;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_exam_question_count_positive
  check (exam_question_count is null or exam_question_count > 0);

alter table public.csp_academy_active_exam_sessions
  add column if not exists locked_pass_score integer;
alter table public.csp_academy_active_exam_sessions
  add column if not exists locked_exam_question_count integer;

create or replace function public._academy_exam_required_correct(p_question_count integer, p_pass_mark integer)
returns integer
language plpgsql
immutable
as $$
begin
  if p_question_count is null or p_question_count < 1 then
    return 0;
  end if;
  if p_pass_mark is null or p_pass_mark < 0 or p_pass_mark > 100 then
    raise exception 'pass_mark_invalid';
  end if;
  return ceil(p_question_count::numeric * p_pass_mark / 100.0)::int;
end;
$$;

create or replace function public._csp_academy_lock_exam_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.csp_academy_courses%rowtype;
begin
  if new.locked_pass_score is null and new.course_id is not null then
    select * into v_course from public.csp_academy_courses where id = new.course_id;
    if found then
      new.locked_pass_score := v_course.pass_score;
      new.locked_exam_question_count := coalesce(
        nullif(jsonb_array_length(coalesce(new.issued_positions, '[]'::jsonb)), 0),
        v_course.exam_question_count
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists csp_academy_lock_exam_rules on public.csp_academy_active_exam_sessions;
create trigger csp_academy_lock_exam_rules
before insert or update of issued_positions, course_id
on public.csp_academy_active_exam_sessions
for each row
execute procedure public._csp_academy_lock_exam_rules();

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

create or replace function public.set_academy_studio_exam_rules(
  p_course_id uuid,
  p_exam_question_count integer,
  p_passing_threshold integer
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_bank integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_exam_question_count is null or p_exam_question_count < 1 then
    return jsonb_build_object('ok', false, 'error', 'question_count_invalid');
  end if;
  if p_passing_threshold is null or p_passing_threshold < 0 or p_passing_threshold > 100 then
    return jsonb_build_object('ok', false, 'error', 'pass_mark_invalid');
  end if;

  v_course := public._academy_studio_require_course_write(p_course_id);
  select count(*)::int into v_bank
    from public.academy_studio_questions
   where course_id = v_course.id;

  update public.academy_studio_courses
     set exam_question_count = p_exam_question_count,
         passing_threshold = p_passing_threshold,
         updated_at = now()
   where id = v_course.id
   returning * into v_course;

  if v_course.csp_course_id is not null then
    update public.csp_academy_courses
       set pass_score = p_passing_threshold,
           exam_question_count = p_exam_question_count
     where id = v_course.csp_course_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'course_id', v_course.id,
    'exam_question_count', v_course.exam_question_count,
    'passing_threshold', v_course.passing_threshold,
    'bank_size', v_bank,
    'required_correct', public._academy_exam_required_correct(p_exam_question_count, p_passing_threshold)
  );
end;
$$;

revoke all on function public.set_academy_studio_exam_rules(uuid, integer, integer) from public, anon;
grant execute on function public.set_academy_studio_exam_rules(uuid, integer, integer) to authenticated;
revoke all on function public._academy_exam_required_correct(integer, integer) from public, anon, authenticated;

create or replace function public.set_academy_studio_course_product(
  p_course_id uuid,
  p_product_key text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_key text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  v_key := lower(nullif(btrim(coalesce(p_product_key, '')), ''));
  if v_key is null or v_key !~ '^[a-z0-9_]{2,32}$' then
    return jsonb_build_object('ok', false, 'error', 'product_family_required');
  end if;

  v_course := public._academy_studio_require_course_write(p_course_id);

  if coalesce(v_course.csp_issuer_kind, '') = 'company' then
    if v_key !~ '^[a-f0-9]{32}$' then
      return jsonb_build_object('ok', false, 'error', 'product_family_required');
    end if;
  elsif not exists (
    select 1 from public.csp_sales_products where product_key = v_key
  ) then
    return jsonb_build_object('ok', false, 'error', 'product_family_required');
  end if;

  update public.academy_studio_courses
     set csp_product_key = v_key,
         updated_at = now()
   where id = v_course.id
   returning * into v_course;

  return jsonb_build_object(
    'ok', true,
    'course_id', v_course.id,
    'csp_product_key', v_course.csp_product_key
  );
end;
$$;

revoke all on function public.set_academy_studio_course_product(uuid, text) from public, anon;
grant execute on function public.set_academy_studio_course_product(uuid, text) to authenticated;


create or replace function public.csp_list_eligible_academy_courses(p_locale text default 'en')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_identity jsonb;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_courses jsonb := '[]'::jsonb;
  v_platform_name text := 'Aipify Group AS';
  v_platform_org text := '937978960';
  v_platform_country text := 'Norway';
  v_aipify boolean;
  v_company boolean;
begin
  v_identity := public._csp_academy_training_identity();
  if coalesce((v_identity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_identity ->> 'error', 'partner_not_found'),
      'courses', '[]'::jsonb
    );
  end if;

  v_aipify := coalesce((v_identity ->> 'aipify_training')::boolean, false);
  v_company := coalesce((v_identity ->> 'company_training')::boolean, false);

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
      c.pass_score,
      ceil(c.pass_score::numeric * greatest(c.exam_question_count, 1) / 100.0)::int as pass_correct,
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
        (v_aipify and c.issuer_kind = 'platform' and c.audience in ('aipify_sellers', 'both'))
        or (
          v_company
          and c.issuer_kind = 'company'
          and c.audience in ('company_sellers', 'both')
          and c.issuer_organization_id is not null
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> ''
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> v_platform_name
          and public._csp_caller_authorized_for_org(c.issuer_organization_id)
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
  v_identity jsonb;
  v_uid uuid := auth.uid();
  v_partner_id uuid;
  v_course public.csp_academy_courses%rowtype;
  v_session public.csp_academy_active_exam_sessions%rowtype;
  v_total integer;
  v_correct integer;
  v_score integer;
  v_passed boolean;
  v_attempt_id uuid;
  v_cert_status text := null;
  v_submitted integer;
  v_issued integer;
  v_consumed uuid;
  v_pass_score integer;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then
    return jsonb_build_object('found', false, 'error', 'invalid_answers');
  end if;

  v_identity := public._csp_academy_training_identity();
  if coalesce((v_identity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object('found', false, 'error', coalesce(v_identity ->> 'error', 'partner_not_found'));
  end if;
  v_partner_id := nullif(v_identity ->> 'partner_id', '')::uuid;
  perform public._csp_academy_bind_learner_certifications();

  select * into v_course from public.csp_academy_courses where id = p_course_id and published;
  if not found then
    return jsonb_build_object('found', false, 'error', 'course_not_found');
  end if;
  if v_course.issuer_kind = 'platform'
     and coalesce((v_identity ->> 'aipify_training')::boolean, false) is not true then
    return jsonb_build_object('found', false, 'error', 'partner_not_eligible');
  end if;
  if v_course.issuer_kind = 'company' then
    if v_course.issuer_organization_id is null
       or public._csp_caller_authorized_for_org(v_course.issuer_organization_id) is not true then
      return jsonb_build_object('found', false, 'error', 'course_not_authorized');
    end if;
  end if;

  select * into v_session
    from public.csp_academy_active_exam_sessions
   where auth_user_id = v_uid
   for update;
  if not found
     or v_session.course_id is distinct from v_course.id
     or v_session.mode is distinct from 'certification'
     or v_session.submitted_at is not null
     or v_session.abandoned_at is not null
     or v_session.expires_at <= now() then
    return jsonb_build_object('found', false, 'error', 'exam_session_required');
  end if;

  if jsonb_typeof(v_session.issued_positions) is distinct from 'array'
     or jsonb_array_length(v_session.issued_positions) < 1 then
    return jsonb_build_object('found', false, 'error', 'exam_session_required');
  end if;
  v_issued := jsonb_array_length(v_session.issued_positions);

  if (select count(*) from public.csp_academy_attempts
      where course_id = v_course.id
        and submitted_at > now() - interval '24 hours'
        and (
          (v_partner_id is not null and partner_id = v_partner_id)
          or learner_auth_user_id = v_uid
        )) >= 10 then
    return jsonb_build_object('found', false, 'error', 'attempt_limit_reached');
  end if;

  select count(*) into v_submitted
  from jsonb_object_keys(p_answers) k
  where k ~ '^[0-9]+$' or k ~ '^[0-9a-f-]{36}$';

  if v_submitted is distinct from v_issued then
    return jsonb_build_object('found', false, 'error', 'invalid_exam_size', 'submitted', v_submitted);
  end if;

  if exists (
    select 1
      from jsonb_array_elements_text(v_session.issued_positions) issued(pos)
     where issued.pos !~ '^[0-9]+$'
        or not (
          p_answers ? issued.pos
          or exists (
            select 1 from public.csp_academy_questions q
             where q.course_id = v_course.id
               and q.position = issued.pos::integer
               and p_answers ? q.id::text
          )
        )
  ) then
    return jsonb_build_object('found', false, 'error', 'issued_question_set_mismatch');
  end if;

  if exists (
    select 1
      from jsonb_object_keys(p_answers) k
     where (k ~ '^[0-9]+$' or k ~ '^[0-9a-f-]{36}$')
       and not exists (
         select 1
           from public.csp_academy_questions q
           join jsonb_array_elements_text(v_session.issued_positions) issued(pos)
             on issued.pos ~ '^[0-9]+$'
            and issued.pos::integer = q.position
          where q.course_id = v_course.id
            and (k = q.position::text or k = q.id::text)
       )
  ) then
    return jsonb_build_object('found', false, 'error', 'issued_question_set_mismatch');
  end if;

  select count(*),
         count(*) filter (where
           coalesce(p_answers ->> q.id::text, p_answers ->> q.position::text) =
           case
             when jsonb_typeof(q.answer_key) = 'object' and q.answer_key ? 'correct'
               then q.answer_key ->> 'correct'
             when jsonb_typeof(q.answer_key) = 'string'
               then q.answer_key #>> '{}'
             else trim(both '"' from q.answer_key::text)
           end)
  into v_total, v_correct
  from public.csp_academy_questions q
  where q.course_id = v_course.id
    and exists (
      select 1
        from jsonb_array_elements_text(v_session.issued_positions) issued(pos)
       where issued.pos ~ '^[0-9]+$'
         and issued.pos::integer = q.position
    );

  if v_total = 0 then
    return jsonb_build_object('found', false, 'error', 'academy_questions_not_loaded');
  end if;
  if v_total is distinct from v_issued then
    return jsonb_build_object('found', false, 'error', 'incomplete_exam_coverage', 'matched', v_total);
  end if;

  v_pass_score := coalesce(v_session.locked_pass_score, v_course.pass_score);
  v_score := round(100.0 * v_correct / v_total)::integer;
  v_passed := v_correct >= public._academy_exam_required_correct(v_total, v_pass_score);

  update public.csp_academy_active_exam_sessions
     set submitted_at = now(), abandoned_at = null
   where id = v_session.id
     and submitted_at is null
     and abandoned_at is null
     and expires_at > now()
  returning id into v_consumed;
  if v_consumed is null then
    return jsonb_build_object('found', false, 'error', 'exam_session_required');
  end if;

  insert into public.csp_academy_attempts (partner_id, learner_auth_user_id, course_id, score, passed)
  values (v_partner_id, v_uid, v_course.id, v_score, v_passed)
  returning id into v_attempt_id;

  if v_passed and v_course.product_id is not null then
    if v_partner_id is not null then
      update public.csp_product_certifications
         set partner_id = v_partner_id,
             status = 'passed',
             score = v_score,
             passed_at = now()
       where learner_auth_user_id = v_uid
         and product_id = v_course.product_id
         and partner_id is null
         and status <> 'revoked'
      returning status into v_cert_status;
      if v_cert_status is null then
        insert into public.csp_product_certifications (partner_id, learner_auth_user_id, product_id, status, score, passed_at)
        values (v_partner_id, v_uid, v_course.product_id, 'passed', v_score, now())
        on conflict (partner_id, product_id) do update
          set status = 'passed',
              score = excluded.score,
              passed_at = now(),
              learner_auth_user_id = excluded.learner_auth_user_id
          where public.csp_product_certifications.status <> 'revoked'
        returning status into v_cert_status;
      end if;
    else
      insert into public.csp_product_certifications (partner_id, learner_auth_user_id, product_id, status, score, passed_at)
      values (null, v_uid, v_course.product_id, 'passed', v_score, now())
      on conflict (learner_auth_user_id, product_id) where learner_auth_user_id is not null do update
        set status = 'passed', score = excluded.score, passed_at = now()
        where public.csp_product_certifications.status <> 'revoked'
      returning status into v_cert_status;
    end if;
  end if;

  if v_passed
     and v_course.issuer_kind = 'platform'
     and to_regclass('public.growth_partner_app_profiles') is not null then
    update public.growth_partner_app_profiles
       set certification_status = 'passed',
           updated_at = timezone('utc', now())
     where auth_user_id = v_uid
       and certification_status in ('pending', 'in_progress');
  end if;

  perform public._csp_academy_bind_learner_certifications();

  perform public._csp_audit(v_uid, 'partner', 'academy_attempt_recorded',
    'csp_academy_attempts', v_attempt_id,
    jsonb_build_object(
      'partner_id', v_partner_id, 'course_id', v_course.id,
      'score', v_score, 'passed', v_passed,
      'client_score_pct', p_score_pct, 'client_passed', p_passed,
      'certification_status', v_cert_status,
      'scored_questions', v_total,
      'session_id', v_session.id));

  return jsonb_build_object(
    'found', true, 'attempt_id', v_attempt_id,
    'score_pct', v_score, 'passed', v_passed, 'pass_score', v_pass_score,
    'certification_status', v_cert_status,
    'scored_questions', v_total
  );
end;
$$;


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



revoke all on function public.csp_list_eligible_academy_courses(text) from public, anon;
grant execute on function public.csp_list_eligible_academy_courses(text) to authenticated;
revoke all on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) from public, anon;
grant execute on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) to authenticated;
revoke all on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  from public, anon;
grant execute on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  to authenticated;
