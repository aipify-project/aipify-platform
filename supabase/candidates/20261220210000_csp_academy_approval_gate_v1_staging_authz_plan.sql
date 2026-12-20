-- Staging authorization plan for CSP Academy approval gate.
-- Run only after YES_STAGING_CSP_ACADEMY_APPROVAL_GATE_V1 and FORWARD+VERIFY.
-- Uses existing Staging identities discovered at execution time.
-- Do not create users. Do not run on Production.
-- Temporary legal-status probes roll back. Result rows contain PASS/FAIL only.
-- Pending probes use persisted CSP statuses allowed by the live CHECK.
-- certification_required is an application label, not a persisted CSP status.

do $guard$
declare
  v_csp_check text;
begin
  if to_regprocedure('public._csp_academy_status_training(text)') is null
     or to_regprocedure('public._csp_academy_training_identity()') is null
     or to_regprocedure('public.csp_list_eligible_academy_courses(text)') is null then
    raise exception 'csp_academy_approval_gate_plan_requires_apply' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_questions) <> 80 then
    raise exception 'csp_academy_approval_gate_plan_refused_non_staging' using errcode = 'P0001';
  end if;

  select pg_get_constraintdef(oid) into v_csp_check
  from pg_constraint
  where conname = 'csp_partner_profiles_status_check'
  limit 1;

  if v_csp_check is null
     or position('applied' in v_csp_check) = 0
     or position('registered' in v_csp_check) = 0
     or position('under_review' in v_csp_check) = 0
     or position('needs_information' in v_csp_check) = 0
     or position('approved' in v_csp_check) = 0
     or position('certification_required' in v_csp_check) > 0 then
    raise exception 'csp_academy_approval_gate_csp_status_constraint_unexpected' using errcode = 'P0001';
  end if;
end
$guard$;

create temporary table if not exists csp_approval_gate_results (
  test_name text primary key,
  outcome text not null,
  detail text not null
);

do $plan$
declare
  v_learner uuid;
  v_status text;
  v_ident jsonb;
  v_ok boolean := false;
  v_platform integer := 0;
  v_company_before boolean := false;
  v_company_after boolean := false;
begin
  if public._csp_academy_status_training('applied')
     or public._csp_academy_status_training('registered')
     or public._csp_academy_status_training('under_review')
     or public._csp_academy_status_training('needs_information')
     or public._csp_academy_status_training('pending')
     or public._csp_academy_status_training('certification_required') then
    insert into csp_approval_gate_results values (
      'pending_status_not_training', 'FAIL', 'pending_status_still_trainable'
    );
  else
    insert into csp_approval_gate_results values (
      'pending_status_not_training', 'PASS', 'legal_pending_statuses_rejected'
    );
  end if;

  if public._csp_academy_status_training('approved')
     and public._csp_academy_status_training('in_academy')
     and public._csp_academy_status_training('certified')
     and public._csp_academy_status_training('active') then
    insert into csp_approval_gate_results values (
      'approved_status_can_train', 'PASS', 'approved_statuses_accepted'
    );
  else
    insert into csp_approval_gate_results values (
      'approved_status_can_train', 'FAIL', 'approved_statuses_rejected'
    );
  end if;

  if public._csp_academy_status_training('suspended')
     or public._csp_academy_status_training('rejected')
     or public._csp_academy_status_training('terminated') then
    insert into csp_approval_gate_results values (
      'blocked_status_not_training', 'FAIL', 'blocked_status_still_trainable'
    );
  else
    insert into csp_approval_gate_results values (
      'blocked_status_not_training', 'PASS', 'blocked_statuses_rejected'
    );
  end if;

  select p.auth_user_id
    into v_learner
  from public.csp_partner_profiles p
  join public.users u on u.id = p.auth_user_id
  where p.auth_user_id is not null
  order by p.auth_user_id
  limit 1;

  if v_learner is null then
    insert into csp_approval_gate_results values (
      'jwt_pending_catalog_denied', 'FAIL', 'required_staging_fixture_unavailable'
    );
    insert into csp_approval_gate_results values (
      'approved_seller_catalog_available', 'FAIL', 'required_staging_fixture_unavailable'
    );
    insert into csp_approval_gate_results values (
      'pending_keeps_company_training', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      v_ok := true;
      foreach v_status in array array['applied', 'registered', 'under_review', 'needs_information']
      loop
        update public.csp_partner_profiles
        set status = v_status
        where auth_user_id = v_learner;

        if not exists (
          select 1
          from public.csp_partner_profiles p
          where p.auth_user_id = v_learner
            and p.status = v_status
        ) then
          v_ok := false;
        end if;

        perform set_config('request.jwt.claim.sub', v_learner::text, true);
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config(
          'request.jwt.claims',
          json_build_object('sub', v_learner::text, 'role', 'authenticated')::text,
          true
        );
        if auth.uid() is distinct from v_learner then
          raise exception 'csp_approval_gate_jwt_not_switched' using errcode = 'P0001';
        end if;

        v_ident := public._csp_academy_training_identity();
        select count(*)
          into v_platform
        from jsonb_array_elements(
          coalesce(public.csp_list_eligible_academy_courses('en')->'courses', '[]'::jsonb)
        ) c
        where coalesce(c->'issuer'->>'kind', 'platform') = 'platform';

        if public._csp_academy_status_training(v_status)
           or coalesce((v_ident->>'aipify_training')::boolean, false)
           or coalesce(v_platform, 0) <> 0 then
          v_ok := false;
        end if;
      end loop;
      raise exception 'csp_approval_gate_rollback_pending' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'csp_approval_gate_rollback_pending' and v_ok then
          insert into csp_approval_gate_results values (
            'jwt_pending_catalog_denied', 'PASS', 'pending_caller_denied_seller_catalog'
          );
        else
          insert into csp_approval_gate_results values (
            'jwt_pending_catalog_denied', 'FAIL', 'pending_caller_retained_seller_catalog'
          );
        end if;
    end;

    begin
      update public.csp_partner_profiles
      set status = 'approved'
      where auth_user_id = v_learner;

      perform set_config('request.jwt.claim.sub', v_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_learner::text, 'role', 'authenticated')::text,
        true
      );
      if auth.uid() is distinct from v_learner then
        raise exception 'csp_approval_gate_jwt_not_switched' using errcode = 'P0001';
      end if;

      v_ident := public._csp_academy_training_identity();
      select count(*)
        into v_platform
      from jsonb_array_elements(
        coalesce(public.csp_list_eligible_academy_courses('en')->'courses', '[]'::jsonb)
      ) c
      where coalesce(c->'issuer'->>'kind', 'platform') = 'platform';

      v_ok := public._csp_academy_status_training('approved')
        and coalesce((v_ident->>'aipify_training')::boolean, false)
        and coalesce(v_platform, 0) > 0;
      raise exception 'csp_approval_gate_rollback_approved' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'csp_approval_gate_rollback_approved' and v_ok then
          insert into csp_approval_gate_results values (
            'approved_seller_catalog_available', 'PASS', 'approved_mapped_seller_platform_catalog'
          );
        else
          insert into csp_approval_gate_results values (
            'approved_seller_catalog_available', 'FAIL', 'approved_mapped_seller_denied_catalog'
          );
        end if;
    end;

    begin
      perform set_config('request.jwt.claim.sub', v_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_learner::text, 'role', 'authenticated')::text,
        true
      );
      v_ident := public._csp_academy_training_identity();
      v_company_before := coalesce((v_ident->>'company_training')::boolean, false);

      update public.csp_partner_profiles
      set status = 'applied'
      where auth_user_id = v_learner;

      v_ident := public._csp_academy_training_identity();
      v_company_after := coalesce((v_ident->>'company_training')::boolean, false);
      v_ok := v_company_after is not distinct from v_company_before
        and coalesce((v_ident->>'aipify_training')::boolean, false) is not true;
      raise exception 'csp_approval_gate_rollback_company' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'csp_approval_gate_rollback_company' and v_ok then
          insert into csp_approval_gate_results values (
            'pending_keeps_company_training', 'PASS', 'company_training_independent_of_aipify_pending'
          );
        else
          insert into csp_approval_gate_results values (
            'pending_keeps_company_training', 'FAIL', 'aipify_pending_changed_company_training'
          );
        end if;
    end;
  end if;
end
$plan$;

select test_name, outcome, detail
from csp_approval_gate_results
order by test_name;

select
  (select count(*) from public.csp_academy_questions) as csp_questions,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (select count(*) from csp_approval_gate_results where outcome = 'PASS') as authz_pass,
  (select count(*) from csp_approval_gate_results where outcome = 'FAIL') as authz_fail,
  (select count(*) from public.csp_partner_profiles where status in ('applied', 'registered', 'under_review', 'needs_information')) as pending_csp_residue,
  (select count(*) from public.csp_partner_profiles where status = 'certification_required') as illegal_status_residue;
