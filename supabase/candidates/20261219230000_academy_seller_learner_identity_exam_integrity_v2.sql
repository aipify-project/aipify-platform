-- CANDIDATE ONLY — not applied without owner YES naming this V2 pack.
-- Replaces the unapplied V1 follow-up. Do not reuse V1 tokens on these files.
-- Requires V3 Academy parity objects already present (Staging). Production
-- cannot take this file alone: it fail-closes without V3 seed-stop.
-- 1) Restore numeric Academy readiness without demo seed-on-read.
-- 2) Bind Academy training to the actual learner identity, relation-scoped.
-- 3) Require a valid unused certification session and the server-issued
--    question set before scoring or certification persist.
-- Preserve: three platform certification keys and 65 canonical questions.

do $preflight$
begin
  if to_regprocedure('public.get_academy_dashboard()') is null
     or to_regprocedure('public._aac_org_metrics(uuid)') is null
     or to_regprocedure('public._aac_trust_explanation(uuid,numeric)') is null then
    raise exception 'academy_v4_missing_v3_dashboard' using errcode = 'P0001';
  end if;
  if to_regclass('public.csp_academy_courses') is null
     or to_regclass('public.csp_academy_questions') is null
     or to_regclass('public.csp_academy_attempts') is null
     or to_regclass('public.csp_product_certifications') is null
     or to_regclass('public.csp_partner_profiles') is null
     or to_regclass('public.csp_academy_active_exam_sessions') is null then
    raise exception 'academy_v4_missing_csp_academy' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.csp_list_eligible_academy_courses(text)') is null
     or to_regprocedure('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)') is null
     or to_regprocedure('public.csp_begin_academy_exam_session(uuid,text,text,integer)') is null
     or to_regprocedure('public.csp_get_academy_exam_session_for_auth(uuid)') is null then
    raise exception 'academy_v4_missing_academy_rpcs' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._csp_company_issuer_identity(uuid)') is null
     or to_regprocedure('public._csp_academy_pick_locale(jsonb,text)') is null
     or to_regprocedure('public._csp_normalize_academy_product_key(text)') is null then
    raise exception 'academy_v4_missing_company_issuer' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) like '%_aac_seed_paths%' then
    raise exception 'academy_v4_requires_v3_seed_stop' using errcode = 'P0001';
  end if;
end
$preflight$;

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
    'readiness_score', least(100, v_participation + 20),
    'certification_progress_pct', null
  );
end;
$$;

alter table public.csp_academy_attempts
  add column if not exists learner_auth_user_id uuid;
alter table public.csp_product_certifications
  add column if not exists learner_auth_user_id uuid;
alter table public.csp_academy_active_exam_sessions
  add column if not exists issued_positions jsonb not null default '[]'::jsonb;

update public.csp_academy_attempts a
   set learner_auth_user_id = p.auth_user_id
  from public.csp_partner_profiles p
 where a.partner_id = p.id
   and a.learner_auth_user_id is null
   and p.auth_user_id is not null;

update public.csp_product_certifications c
   set learner_auth_user_id = p.auth_user_id
  from public.csp_partner_profiles p
 where c.partner_id = p.id
   and c.learner_auth_user_id is null
   and p.auth_user_id is not null;

alter table public.csp_academy_attempts
  alter column partner_id drop not null;
alter table public.csp_product_certifications
  alter column partner_id drop not null;
alter table public.csp_academy_active_exam_sessions
  alter column partner_id drop not null;

alter table public.csp_academy_attempts
  drop constraint if exists csp_academy_attempts_learner_identity_chk;
alter table public.csp_academy_attempts
  add constraint csp_academy_attempts_learner_identity_chk
  check (partner_id is not null or learner_auth_user_id is not null);

alter table public.csp_product_certifications
  drop constraint if exists csp_product_certifications_learner_identity_chk;
alter table public.csp_product_certifications
  add constraint csp_product_certifications_learner_identity_chk
  check (partner_id is not null or learner_auth_user_id is not null);

alter table public.csp_academy_active_exam_sessions
  drop constraint if exists csp_academy_active_exam_sessions_learner_identity_chk;
alter table public.csp_academy_active_exam_sessions
  add constraint csp_academy_active_exam_sessions_learner_identity_chk
  check (partner_id is not null or auth_user_id is not null);

create unique index if not exists csp_product_certifications_learner_product_uidx
  on public.csp_product_certifications (learner_auth_user_id, product_id)
  where learner_auth_user_id is not null;

create index if not exists csp_academy_attempts_learner_course_idx
  on public.csp_academy_attempts (learner_auth_user_id, course_id, submitted_at desc);

create or replace function public._csp_academy_status_blocked(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in ('suspended', 'rejected', 'terminated', 'declined');
$$;

create or replace function public._csp_academy_status_training(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in (
    'approved', 'active', 'certified', 'in_academy',
    'applied', 'pending', 'certification_required'
  );
$$;

create or replace function public._csp_caller_authorized_for_org(p_org_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_payload jsonb;
  v_ok boolean := false;
begin
  if auth.uid() is null or p_org_id is null then
    return false;
  end if;
  if to_regprocedure('public.list_seller_authorized_companies()') is null then
    return false;
  end if;
  begin
    execute 'select public.list_seller_authorized_companies()' into v_payload;
    if coalesce((v_payload ->> 'ok')::boolean, false) = true
       and jsonb_typeof(v_payload -> 'companies') = 'array' then
      select exists (
        select 1
        from jsonb_array_elements(v_payload -> 'companies') c
        where (c ->> 'company_id')::uuid = p_org_id
           or (c ->> 'organization_id')::uuid = p_org_id
      ) into v_ok;
      return v_ok;
    end if;
  exception when others then
    return false;
  end;
  return false;
end;
$$;

create or replace function public._csp_academy_course_product_key(p_course public.csp_academy_courses)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text;
begin
  if p_course.product_id is not null then
    select p.product_key into v_key
      from public.csp_sales_products p
     where p.id = p_course.product_id;
  end if;
  if v_key is not null and length(btrim(v_key)) >= 2 then
    return btrim(v_key);
  end if;
  if p_course.issuer_kind = 'company' then
    return public._csp_normalize_academy_product_key('c_' || left(replace(p_course.id::text, '-', ''), 16));
  end if;
  return p_course.course_key;
end;
$$;

create or replace function public._csp_academy_issued_question_count(
  p_course public.csp_academy_courses,
  p_product_key text,
  p_bank integer
)
returns integer
language plpgsql
immutable
as $$
begin
  if p_bank is null or p_bank < 1 then
    return 0;
  end if;
  if coalesce(p_course.exam_question_count, 0) > 0 then
    return least(p_course.exam_question_count, p_bank);
  end if;
  -- Live platform exam sizes already used by APP. exam_question_count is 0.
  if lower(btrim(coalesce(p_product_key, ''))) = 'kompis_web' then
    return least(15, p_bank);
  end if;
  return p_bank;
end;
$$;

create or replace function public._csp_academy_training_identity()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_public_status text;
  v_csp_status text;
  v_membership boolean := false;
  v_payload jsonb;
  v_aipify_blocked boolean := false;
  v_aipify boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  select * into v_partner
    from public.csp_partner_profiles
   where auth_user_id = v_uid;
  v_csp_status := case when found then v_partner.status else null end;

  if to_regclass('public.growth_partner_app_profiles') is not null then
    select partner_status into v_public_status
      from public.growth_partner_app_profiles
     where auth_user_id = v_uid
     limit 1;
  end if;

  v_aipify_blocked := public._csp_academy_status_blocked(v_csp_status)
                   or public._csp_academy_status_blocked(v_public_status);
  v_aipify := (not v_aipify_blocked)
          and (
            public._csp_academy_status_training(v_csp_status)
            or public._csp_academy_status_training(v_public_status)
          );

  if to_regprocedure('public.list_seller_authorized_companies()') is not null then
    begin
      execute 'select public.list_seller_authorized_companies()' into v_payload;
      v_membership := coalesce((v_payload ->> 'ok')::boolean, false) = true
        and jsonb_typeof(v_payload -> 'companies') = 'array'
        and jsonb_array_length(v_payload -> 'companies') > 0;
    exception when others then
      v_membership := false;
    end;
  end if;

  if not v_aipify and not v_membership then
    if v_aipify_blocked or v_csp_status is not null then
      return jsonb_build_object('ok', false, 'error', 'partner_not_eligible', 'auth_user_id', v_uid);
    end if;
    return jsonb_build_object('ok', false, 'error', 'partner_not_found', 'auth_user_id', v_uid);
  end if;

  return jsonb_build_object(
    'ok', true,
    'auth_user_id', v_uid,
    'partner_id', v_partner.id,
    'csp_status', v_csp_status,
    'public_status', v_public_status,
    'aipify_training', v_aipify,
    'company_training', v_membership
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
  v_identity jsonb;
  v_uid uuid := auth.uid();
  v_partner_id uuid;
  v_course public.csp_academy_courses%rowtype;
  v_mode text := lower(btrim(coalesce(p_mode, '')));
  v_ttl integer := greatest(300, least(coalesce(p_ttl_seconds, 14400), 28800));
  v_row public.csp_academy_active_exam_sessions%rowtype;
  v_product_key text;
  v_bank integer;
  v_issue integer;
  v_issued jsonb;
  v_existing public.csp_academy_active_exam_sessions%rowtype;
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

  v_identity := public._csp_academy_training_identity();
  if coalesce((v_identity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', coalesce(v_identity ->> 'error', 'partner_not_found'));
  end if;
  v_partner_id := nullif(v_identity ->> 'partner_id', '')::uuid;

  select * into v_course from public.csp_academy_courses where id = p_course_id and published;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'course_not_found');
  end if;
  if v_course.issuer_kind = 'platform'
     and coalesce((v_identity ->> 'aipify_training')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible');
  end if;
  if v_course.issuer_kind = 'company' then
    if v_course.issuer_organization_id is null
       or public._csp_caller_authorized_for_org(v_course.issuer_organization_id) is not true then
      return jsonb_build_object('ok', false, 'error', 'course_not_authorized');
    end if;
  end if;

  v_product_key := public._csp_academy_course_product_key(v_course);
  if v_product_key is null
     or (
       lower(btrim(p_product_key)) is distinct from lower(v_product_key)
       and lower(btrim(p_product_key)) is distinct from lower(v_course.course_key)
     ) then
    return jsonb_build_object('ok', false, 'error', 'product_course_mismatch');
  end if;

  select * into v_existing
    from public.csp_academy_active_exam_sessions
   where auth_user_id = v_uid
   for update;
  if found
     and v_existing.submitted_at is null
     and v_existing.abandoned_at is null
     and v_existing.expires_at > now()
     and v_existing.course_id = v_course.id
     and v_existing.mode = v_mode
     and lower(v_existing.product_key) = lower(v_product_key)
     and jsonb_typeof(coalesce(v_existing.issued_positions, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(v_existing.issued_positions, '[]'::jsonb)) > 0 then
    return jsonb_build_object(
      'ok', true,
      'active', true,
      'resumed', true,
      'session_id', v_existing.id,
      'course_id', v_existing.course_id,
      'product_key', v_existing.product_key,
      'mode', v_existing.mode,
      'expires_at', v_existing.expires_at,
      'issued_positions', v_existing.issued_positions
    );
  end if;

  select count(*) into v_bank
    from public.csp_academy_questions q
   where q.course_id = v_course.id;
  v_issue := public._csp_academy_issued_question_count(v_course, v_product_key, v_bank);
  if v_issue < 1 then
    return jsonb_build_object('ok', false, 'error', 'academy_questions_not_loaded');
  end if;

  select coalesce(jsonb_agg(to_jsonb(s.position) order by s.position), '[]'::jsonb)
    into v_issued
    from (
      select q.position
        from public.csp_academy_questions q
       where q.course_id = v_course.id
       order by random()
       limit v_issue
    ) s;

  if jsonb_typeof(v_issued) is distinct from 'array'
     or jsonb_array_length(v_issued) is distinct from v_issue then
    return jsonb_build_object('ok', false, 'error', 'academy_questions_not_loaded');
  end if;

  insert into public.csp_academy_active_exam_sessions (
    partner_id, auth_user_id, course_id, product_key, mode, expires_at, issued_positions
  ) values (
    v_partner_id, v_uid, v_course.id, v_product_key, v_mode,
    now() + make_interval(secs => v_ttl), v_issued
  )
  on conflict (auth_user_id) do update set
    partner_id = excluded.partner_id,
    course_id = excluded.course_id,
    product_key = excluded.product_key,
    mode = excluded.mode,
    started_at = now(),
    expires_at = excluded.expires_at,
    abandoned_at = null,
    submitted_at = null,
    issued_positions = excluded.issued_positions
  returning * into v_row;

  perform public._csp_audit(
    v_uid, 'partner', 'academy_exam_session_begin',
    'csp_academy_active_exam_sessions', v_row.id,
    jsonb_build_object(
      'course_id', v_course.id,
      'product_key', v_row.product_key,
      'mode', v_row.mode,
      'issued_count', jsonb_array_length(v_row.issued_positions)
    )
  );

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'resumed', false,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'expires_at', v_row.expires_at,
    'issued_positions', v_row.issued_positions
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
    'issued_positions', coalesce(v_row.issued_positions, '[]'::jsonb),
    'reason', 'kompis_disabled_during_exam'
  );
end;
$$;

create or replace function public.csp_get_academy_exam_session_questions(p_locale text default 'en')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_identity jsonb;
  v_row public.csp_academy_active_exam_sessions%rowtype;
  v_course public.csp_academy_courses%rowtype;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_questions jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'questions', '[]'::jsonb);
  end if;

  v_identity := public._csp_academy_training_identity();
  if coalesce((v_identity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_identity ->> 'error', 'partner_not_found'),
      'questions', '[]'::jsonb
    );
  end if;

  select * into v_row
    from public.csp_academy_active_exam_sessions
   where auth_user_id = v_uid
     and submitted_at is null
     and abandoned_at is null
     and expires_at > now();
  if not found then
    return jsonb_build_object('ok', false, 'error', 'exam_session_required', 'questions', '[]'::jsonb);
  end if;

  select * into v_course from public.csp_academy_courses where id = v_row.course_id and published;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'course_not_found', 'questions', '[]'::jsonb);
  end if;
  if v_course.issuer_kind = 'platform'
     and coalesce((v_identity ->> 'aipify_training')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible', 'questions', '[]'::jsonb);
  end if;
  if v_course.issuer_kind = 'company' then
    if v_course.issuer_organization_id is null
       or public._csp_caller_authorized_for_org(v_course.issuer_organization_id) is not true then
      return jsonb_build_object('ok', false, 'error', 'course_not_authorized', 'questions', '[]'::jsonb);
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id,
      'position', q.position,
      'question_blocks', q.question_blocks
    ) order by q.position), '[]'::jsonb)
    into v_questions
    from public.csp_academy_questions q
   where q.course_id = v_row.course_id
     and exists (
       select 1
         from jsonb_array_elements_text(coalesce(v_row.issued_positions, '[]'::jsonb)) p
        where p ~ '^[0-9]+$'
          and p::integer = q.position
     );

  return jsonb_build_object(
    'ok', true,
    'session_id', v_row.id,
    'course_id', v_row.course_id,
    'product_key', v_row.product_key,
    'mode', v_row.mode,
    'locale', v_locale,
    'issued_positions', coalesce(v_row.issued_positions, '[]'::jsonb),
    'questions', v_questions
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

  v_score := round(100.0 * v_correct / v_total)::integer;
  v_passed := v_score >= v_course.pass_score;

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
    'score_pct', v_score, 'passed', v_passed, 'pass_score', v_course.pass_score,
    'certification_status', v_cert_status,
    'scored_questions', v_total
  );
end;
$$;

revoke all on function public._csp_academy_status_blocked(text) from public, anon, authenticated;
revoke all on function public._csp_academy_status_training(text) from public, anon, authenticated;
revoke all on function public._csp_caller_authorized_for_org(uuid) from public, anon, authenticated;
revoke all on function public._csp_academy_course_product_key(public.csp_academy_courses) from public, anon, authenticated;
revoke all on function public._csp_academy_issued_question_count(public.csp_academy_courses, text, integer) from public, anon, authenticated;
revoke all on function public._csp_academy_training_identity() from public, anon, authenticated;
revoke all on function public.csp_list_eligible_academy_courses(text) from public, anon;
grant execute on function public.csp_list_eligible_academy_courses(text) to authenticated;
revoke all on function public.csp_begin_academy_exam_session(uuid, text, text, integer) from public, anon;
grant execute on function public.csp_begin_academy_exam_session(uuid, text, text, integer) to authenticated;
revoke all on function public.csp_get_academy_exam_session_for_auth(uuid) from public, anon;
grant execute on function public.csp_get_academy_exam_session_for_auth(uuid) to authenticated, service_role;
revoke all on function public.csp_get_academy_exam_session_questions(text) from public, anon;
grant execute on function public.csp_get_academy_exam_session_questions(text) to authenticated;
revoke all on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) from public, anon;
grant execute on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) to authenticated;

do $verify$
begin
  if pg_get_functiondef('public._aac_org_metrics(uuid)'::regprocedure) not like '%least(100, v_participation + 20)%' then
    raise exception 'academy_v4_readiness_not_numeric' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) like '%_aac_seed_paths%' then
    raise exception 'academy_v4_seed_on_read_returned' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
       not like '%exam_session_required%' then
    raise exception 'academy_v4_record_missing_session_guard' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_courses
        where published = true
          and issuer_kind = 'platform'
          and course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')) <> 3 then
    raise exception 'academy_v4_certification_keys_changed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_questions q
        join public.csp_academy_courses c on c.id = q.course_id
       where c.issuer_kind = 'platform'
         and c.course_key in ('kompis_bedrift_v1', 'kompis_web_v1', 'sales_partner_v1')) <> 65 then
    raise exception 'academy_v4_canonical_questions_changed' using errcode = 'P0001';
  end if;
end
$verify$;
