-- Staging authorization plan for CSP Academy approval gate.
-- Run only after YES_STAGING_CSP_ACADEMY_APPROVAL_GATE_V1 and FORWARD+VERIFY.
-- Uses existing Staging identities. Do not create users. Do not run on Production.
-- Temporary status probes roll back. Result rows contain PASS/FAIL only.

do $guard$
begin
  if to_regprocedure('public._csp_academy_status_training(text)') is null then
    raise exception 'csp_academy_approval_gate_plan_requires_apply' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_questions) <> 80 then
    raise exception 'csp_academy_approval_gate_plan_refused_non_staging' using errcode = 'P0001';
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
  v_ok boolean := false;
begin
  if public._csp_academy_status_training('certification_required')
     or public._csp_academy_status_training('applied')
     or public._csp_academy_status_training('pending')
     or public._csp_academy_status_training('under_review') then
    insert into csp_approval_gate_results values (
      'pending_status_not_training', 'FAIL', 'pending_status_still_trainable'
    );
  else
    insert into csp_approval_gate_results values (
      'pending_status_not_training', 'PASS', 'pending_statuses_rejected'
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

  select p.auth_user_id into v_learner
  from public.csp_partner_profiles p
  where p.auth_user_id is not null
  order by p.auth_user_id
  limit 1;

  if v_learner is null then
    insert into csp_approval_gate_results values (
      'jwt_pending_catalog_denied', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      update public.csp_partner_profiles
      set status = 'certification_required'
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
      v_ok := public._csp_academy_status_training('certification_required') is not true
        and coalesce(
          (public._csp_academy_training_identity()->>'aipify_training')::boolean,
          false
        ) is not true;
      if v_ok and to_regprocedure('public.csp_list_eligible_academy_courses(text)') is not null then
        begin
          v_ok := not exists (
            select 1
            from jsonb_array_elements(
              coalesce(public.csp_list_eligible_academy_courses('en')->'courses', '[]'::jsonb)
            ) c
            where coalesce(c->'issuer'->>'kind', 'platform') = 'platform'
          );
        exception when others then
          v_ok := false;
        end;
      end if;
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
  (select count(*) from csp_approval_gate_results where outcome = 'FAIL') as authz_fail;
