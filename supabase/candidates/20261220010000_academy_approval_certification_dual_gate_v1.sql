-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Staging follow-up after V2 exam integrity. Requires V2 learner identity.
-- Production cannot take this file alone.
-- Syncs Aipify Academy pass onto growth_partner_app_profiles.certification_status
-- without changing partner_status, creating a CSP partner, or opening sales.
-- Company course passes do not write Aipify certification_status.
-- Binds learner-only product certificates to an existing CSP partner_id so
-- Agent 1 product-sale checks can see the same certificate after approval.
-- Preserve: three platform certification keys and 65 canonical questions.

do $preflight$
begin
  if to_regprocedure('public._csp_academy_training_identity()') is null
     or to_regprocedure('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)') is null then
    raise exception 'academy_v4_dual_gate_requires_v2_identity' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
       not like '%exam_session_required%' then
    raise exception 'academy_v4_dual_gate_requires_v2_session' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.get_academy_dashboard()'::regprocedure) like '%_aac_seed_paths%' then
    raise exception 'academy_v4_dual_gate_requires_v3_seed_stop' using errcode = 'P0001';
  end if;
  if to_regclass('public.growth_partner_app_profiles') is null then
    raise exception 'academy_v4_dual_gate_missing_growth_profiles' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public._csp_academy_bind_learner_certifications()
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_partner_id uuid;
  v_partner_status text;
begin
  if v_uid is null then
    return;
  end if;
  select id, status into v_partner_id, v_partner_status
    from public.csp_partner_profiles
   where auth_user_id = v_uid;
  if v_partner_id is null then
    return;
  end if;
  if public._csp_academy_status_blocked(v_partner_status) then
    return;
  end if;

  update public.csp_product_certifications c
     set partner_id = v_partner_id
   where c.learner_auth_user_id = v_uid
     and c.partner_id is null
     and c.status = 'passed'
     and exists (
       select 1
         from public.csp_academy_courses ac
        where ac.product_id = c.product_id
          and ac.issuer_kind = 'platform'
     )
     and not exists (
       select 1
         from public.csp_product_certifications existing
        where existing.partner_id = v_partner_id
          and existing.product_id = c.product_id
     );
end;
$$;

revoke all on function public._csp_academy_bind_learner_certifications() from public, anon, authenticated;

create or replace function public.csp_sync_academy_learner_certification()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_identity jsonb;
  v_passed boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  v_identity := public._csp_academy_training_identity();
  if coalesce((v_identity ->> 'ok')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', coalesce(v_identity ->> 'error', 'partner_not_found'));
  end if;

  perform public._csp_academy_bind_learner_certifications();

  select exists (
    select 1
      from public.csp_product_certifications c
      join public.csp_academy_courses ac on ac.product_id = c.product_id
     where ac.issuer_kind = 'platform'
       and c.status = 'passed'
       and (
         c.learner_auth_user_id = v_uid
         or (
           nullif(v_identity ->> 'partner_id', '') is not null
           and c.partner_id = nullif(v_identity ->> 'partner_id', '')::uuid
         )
       )
  ) into v_passed;

  if v_passed and to_regclass('public.growth_partner_app_profiles') is not null then
    update public.growth_partner_app_profiles
       set certification_status = 'passed',
           updated_at = timezone('utc', now())
     where auth_user_id = v_uid
       and certification_status in ('pending', 'in_progress');
  end if;

  return jsonb_build_object(
    'ok', true,
    'certification_passed', v_passed,
    'partner_id', v_identity ->> 'partner_id'
  );
end;
$$;

revoke all on function public.csp_sync_academy_learner_certification() from public, anon;
grant execute on function public.csp_sync_academy_learner_certification() to authenticated;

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
    'score_pct', v_score, 'passed', v_passed, 'pass_score', v_course.pass_score,
    'certification_status', v_cert_status,
    'scored_questions', v_total
  );
end;
$$;

revoke all on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) from public, anon;
grant execute on function public.csp_record_academy_attempt(uuid, numeric, boolean, jsonb) to authenticated;

do $verify$
begin
  if pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
       not like '%growth_partner_app_profiles%' then
    raise exception 'academy_v4_dual_gate_missing_cert_sync' using errcode = 'P0001';
  end if;
  if pg_get_functiondef('public.csp_record_academy_attempt(uuid,numeric,boolean,jsonb)'::regprocedure)
       not like '%_csp_academy_bind_learner_certifications%' then
    raise exception 'academy_v4_dual_gate_missing_partner_bind' using errcode = 'P0001';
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
