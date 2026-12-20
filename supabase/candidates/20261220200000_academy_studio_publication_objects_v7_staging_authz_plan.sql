-- Staging authorization plan for V7. Run only after
-- YES_STAGING_ACADEMY_STUDIO_PUBLICATION_OBJECTS_V7 and FORWARD+VERIFY.
-- Uses existing Staging identities discovered at execution time.
-- Do not create users. Do not run on Production.
-- Positive notify/enroll writes and temporary legal-status probes roll back.
-- Result rows contain test names and PASS/FAIL only. No identity values.
-- Pending probes use persisted CSP statuses allowed by the live CHECK.
-- certification_required is an application label, not a persisted CSP status.

do $guard$
declare
  v_csp_check text;
  v_org_check text;
begin
  if to_regprocedure('public._academy_studio_user_may_access(uuid,uuid)') is null
     or to_regprocedure('public.notify_academy_course_published(uuid,text,text,text)') is null
     or to_regprocedure('public._academy_studio_notification_visible(text,jsonb)') is null
     or to_regprocedure('public.list_presence_notification_inbox(text,integer,integer)') is null
     or to_regprocedure('public._academy_studio_caller_is_company_admin(uuid)') is null
     or to_regprocedure('public._academy_studio_require_company_course_admin(uuid)') is null
     or to_regprocedure('public.get_academy_studio_center(text)') is null
     or to_regprocedure('public.record_academy_studio_action(text,jsonb)') is null
     or to_regprocedure('public.enroll_academy_studio_course(uuid)') is null
     or to_regprocedure('public.record_academy_studio_lesson_progress(uuid,uuid)') is null
     or to_regprocedure('public.complete_academy_studio_course(uuid)') is null then
    raise exception 'v7_authz_plan_requires_applied_v7' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_questions) <> 80 then
    raise exception 'v7_authz_plan_refused_non_staging_or_question_drift' using errcode = 'P0001';
  end if;

  select pg_get_constraintdef(oid) into v_csp_check
  from pg_constraint
  where conname = 'csp_partner_profiles_status_check'
  limit 1;
  select pg_get_constraintdef(oid) into v_org_check
  from pg_constraint
  where conname = 'organization_users_status_check'
  limit 1;

  if v_csp_check is null
     or position('applied' in v_csp_check) = 0
     or position('registered' in v_csp_check) = 0
     or position('under_review' in v_csp_check) = 0
     or position('needs_information' in v_csp_check) = 0
     or position('certification_required' in v_csp_check) > 0 then
    raise exception 'v7_authz_plan_csp_status_constraint_unexpected' using errcode = 'P0001';
  end if;
  if v_org_check is null
     or position('invited' in v_org_check) = 0
     or position('suspended' in v_org_check) = 0
     or position('removed' in v_org_check) = 0
     or position('inactive' in v_org_check) > 0 then
    raise exception 'v7_authz_plan_org_status_constraint_unexpected' using errcode = 'P0001';
  end if;
end
$guard$;

create temporary table if not exists v7_authz_results (
  test_name text primary key,
  outcome text not null,
  detail text not null
);

do $plan$
declare
  v_learner uuid;
  v_mapped_learner uuid;
  v_mapped_users_id uuid;
  v_blocked uuid;
  v_admin_out uuid;
  v_company_admin uuid;
  v_publisher uuid;
  v_eligible uuid;
  v_inactive_user uuid;
  v_inactive_org uuid;
  v_active_user uuid;
  v_active_org uuid;
  v_ordinary_member uuid;
  v_company_seller uuid;
  v_platform_course uuid;
  v_seller_course uuid;
  v_seller_course_title text;
  v_seller_course_hidden boolean := false;
  v_company_course uuid;
  v_customers_course uuid;
  v_module uuid;
  v_seller_module uuid;
  v_catalog jsonb;
  v_enroll jsonb;
  v_progress jsonb;
  v_complete jsonb;
  v_notify jsonb;
  v_notify_again jsonb;
  v_list jsonb;
  v_center jsonb;
  v_start jsonb;
  v_complete_action jsonb;
  v_before integer;
  v_mid integer;
  v_after integer;
  v_title text;
  v_certs_before integer;
  v_certs_after integer;
  v_status text;
  v_progress_before integer;
  v_progress_after integer;
  v_orig_csp text;
  v_readback text;
  v_pending_status text;
  v_org_status text;
  v_notify_ok boolean := false;
  v_enroll_ok boolean := false;
  v_dedupe_ok boolean := false;
  v_pending_ok boolean := false;
  v_pending_action_ok boolean := false;
  v_pending_center_ok boolean := false;
  v_cross_action_ok boolean := false;
  v_independent_ok boolean := false;
  v_pending_independent_ok boolean := false;
  v_inactive_ok boolean := false;
  v_approved_ok boolean := false;
  v_ordinary_ok boolean := false;
  v_active_ok boolean := false;
  v_jwt_ok boolean := false;
  v_pending_all_ok boolean := true;
  v_inactive_all_ok boolean := true;
begin
  select c.id into v_platform_course
  from public.academy_studio_courses c
  where c.status = 'published'
    and coalesce(c.csp_issuer_kind, 'platform') = 'platform'
  order by c.updated_at desc
  limit 1;

  select c.id, c.title
    into v_seller_course, v_seller_course_title
  from public.academy_studio_courses c
  where c.status = 'published'
    and c.audience in ('growth_partners', 'aipify_sellers', 'growth_partner_managers')
    and c.title not in ('Growth Partner Onboarding', 'Shopify Installation Training')
  order by c.updated_at desc
  limit 1;

  if v_seller_course is null then
    select c.id, c.title
      into v_seller_course, v_seller_course_title
    from public.academy_studio_courses c
    where c.status = 'published'
      and c.audience in ('growth_partners', 'aipify_sellers', 'growth_partner_managers')
    order by c.updated_at desc
    limit 1;
    v_seller_course_hidden := v_seller_course is not null;
  end if;

  select c.id into v_customers_course
  from public.academy_studio_courses c
  where c.status = 'published'
    and c.audience = 'customers'
  order by c.updated_at desc
  limit 1;

  select c.id into v_company_course
  from public.academy_studio_courses c
  where c.csp_issuer_kind = 'company'
  order by case when c.status = 'published' then 0 else 1 end, c.updated_at desc
  limit 1;

  -- Pending and Studio-action probes require a real public.users mapping.
  select p.auth_user_id, u.id
    into v_mapped_learner, v_mapped_users_id
  from public.csp_partner_profiles p
  join public.users u on u.auth_user_id = p.auth_user_id
  where p.auth_user_id is not null
    and not exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = p.auth_user_id
    )
    and public._academy_studio_user_company_seller(p.auth_user_id, null) is not true
  order by p.auth_user_id
  limit 1;

  v_learner := v_mapped_learner;
  if v_learner is null then
    select p.auth_user_id into v_learner
    from public.csp_partner_profiles p
    where p.auth_user_id is not null
      and not exists (
        select 1 from public.platform_admins pa where pa.auth_user_id = p.auth_user_id
      )
      and not exists (
        select 1
        from public.users u
        join public.organization_users ou on ou.user_id = u.id
        where u.auth_user_id = p.auth_user_id
          and ou.status = 'active'
          and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
      )
      and public._academy_studio_user_company_seller(p.auth_user_id, null) is not true
    order by p.auth_user_id
    limit 1;
  end if;

  select p.auth_user_id into v_blocked
  from public.csp_partner_profiles p
  where p.auth_user_id is not null
    and lower(coalesce(p.status, '')) in ('suspended', 'rejected', 'terminated', 'declined')
  order by p.auth_user_id
  limit 1;

  select u.auth_user_id into v_admin_out
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  join public.academy_studio_courses c on c.id = v_company_course
  where ou.status = 'active'
    and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    and ou.organization_id is distinct from c.csp_issuer_organization_id
    and not exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = u.auth_user_id
    )
  order by u.auth_user_id
  limit 1;

  select u.auth_user_id into v_company_admin
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  join public.academy_studio_courses c on c.id = v_company_course
  where ou.status = 'active'
    and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    and ou.organization_id = c.csp_issuer_organization_id
  order by u.auth_user_id
  limit 1;

  select pa.auth_user_id into v_publisher
  from public.platform_admins pa
  where pa.auth_user_id is not null
  order by pa.auth_user_id
  limit 1;

  select p.auth_user_id into v_company_seller
  from public.sales_partner_program_memberships m
  join public.sales_partner_programs pr on pr.id = m.program_id
  join public.users u on u.id = m.seller_user_id or u.auth_user_id = m.seller_user_id
  join public.csp_partner_profiles p on p.auth_user_id = u.auth_user_id
  where m.role = 'seller'
    and m.status = 'active'
    and pr.kind = 'tenant_commercial'
    and p.auth_user_id is not null
  order by p.auth_user_id
  limit 1;

  if v_company_seller is null then
    select u.auth_user_id into v_company_seller
    from public.sales_partner_program_memberships m
    join public.sales_partner_programs pr on pr.id = m.program_id
    join public.users u on u.id = m.seller_user_id or u.auth_user_id = m.seller_user_id
    where m.role = 'seller'
      and m.status = 'active'
      and pr.kind = 'tenant_commercial'
      and u.auth_user_id is not null
    order by u.auth_user_id
    limit 1;
  end if;

  select u.auth_user_id, ou.organization_id
    into v_inactive_user, v_inactive_org
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id is not null
    and ou.status in ('invited', 'suspended', 'removed')
    and not exists (
      select 1
      from public.organization_users active_ou
      where active_ou.user_id = u.id
        and active_ou.organization_id = ou.organization_id
        and active_ou.status = 'active'
    )
  order by u.auth_user_id
  limit 1;

  select u.auth_user_id, ou.organization_id
    into v_active_user, v_active_org
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id is not null
    and ou.status = 'active'
    and not exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = u.auth_user_id
    )
  order by u.auth_user_id
  limit 1;

  select u.auth_user_id into v_ordinary_member
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id is not null
    and ou.status = 'active'
    and not exists (
      select 1 from public.platform_admins pa where pa.auth_user_id = u.auth_user_id
    )
    and public._academy_studio_user_aipify_seller(u.auth_user_id) is not true
    and public._academy_studio_user_company_seller(u.auth_user_id, null) is not true
  order by u.auth_user_id
  limit 1;

  select u.auth_user_id, c.id
    into v_eligible, v_platform_course
  from public.users u
  join public.academy_studio_courses c on c.status = 'published'
  where u.auth_user_id is not null
    and public._academy_studio_user_may_access(c.id, u.auth_user_id)
  order by c.updated_at desc, u.auth_user_id
  limit 1;

  if v_platform_course is null then
    select c.id into v_platform_course
    from public.academy_studio_courses c
    where c.status = 'published'
      and coalesce(c.csp_issuer_kind, 'platform') = 'platform'
    order by c.updated_at desc
    limit 1;
  end if;

  if v_platform_course is not null then
    select m.id into v_module
    from public.academy_studio_modules m
    where m.course_id = v_platform_course
    order by m.module_order
    limit 1;
  end if;

  if v_seller_course is not null then
    select m.id into v_seller_module
    from public.academy_studio_modules m
    where m.course_id = v_seller_course
    order by m.module_order
    limit 1;
  end if;

  -- JWT subject must actually switch. Silent postgres identity is not a test.
  if v_learner is null then
    insert into v7_authz_results values (
      'jwt_subject_switches', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    perform set_config('request.jwt.claim.sub', v_learner::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config(
      'request.jwt.claims',
      json_build_object('sub', v_learner::text, 'role', 'authenticated')::text,
      true
    );
    v_jwt_ok := auth.uid() is not distinct from v_learner;
    if v_jwt_ok then
      insert into v7_authz_results values (
        'jwt_subject_switches', 'PASS', 'auth_uid_matches_requested_subject'
      );
    else
      insert into v7_authz_results values (
        'jwt_subject_switches', 'FAIL', 'auth_uid_did_not_switch'
      );
    end if;
  end if;

  -- NEGATIVE: ordinary learner cannot publish notifications
  if v_learner is null or v_platform_course is null or not v_jwt_ok then
    insert into v7_authz_results values (
      'learner_cannot_notify', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      perform set_config('request.jwt.claim.sub', v_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_learner::text, 'role', 'authenticated')::text,
        true
      );
      select count(*) into v_before from public.presence_notifications
      where event_type = 'academy_course_published';
      begin
        v_notify := public.notify_academy_course_published(
          v_platform_course, 'ignored', 'platform', '/ignored'
        );
        insert into v7_authz_results values (
          'learner_cannot_notify', 'FAIL', 'learner_notify_succeeded'
        );
      exception when others then
        select count(*) into v_after from public.presence_notifications
        where event_type = 'academy_course_published';
        if v_after = v_before then
          insert into v7_authz_results values (
            'learner_cannot_notify', 'PASS', 'unauthorized_and_notifications_unchanged'
          );
        else
          insert into v7_authz_results values (
            'learner_cannot_notify', 'FAIL', 'notifications_changed'
          );
        end if;
      end;
    end;
  end if;

  -- NEGATIVE: company administrator cannot operate across tenants
  if v_admin_out is null or v_company_course is null then
    insert into v7_authz_results values (
      'company_admin_cannot_cross_tenant', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    select status into v_status from public.academy_studio_courses where id = v_company_course;
    begin
      perform set_config('request.jwt.claim.sub', v_admin_out::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_admin_out::text, 'role', 'authenticated')::text,
        true
      );
      if auth.uid() is distinct from v_admin_out then
        insert into v7_authz_results values (
          'company_admin_cannot_cross_tenant', 'FAIL', 'auth_uid_did_not_switch'
        );
      else
      begin
        perform public.unpublish_academy_studio_course(v_company_course);
        insert into v7_authz_results values (
          'company_admin_cannot_cross_tenant', 'FAIL', 'cross_tenant_unpublish_succeeded'
        );
      exception when others then
        if (select status from public.academy_studio_courses where id = v_company_course) = v_status then
          insert into v7_authz_results values (
            'company_admin_cannot_cross_tenant', 'PASS', 'unauthorized_and_course_unchanged'
          );
        else
          insert into v7_authz_results values (
            'company_admin_cannot_cross_tenant', 'FAIL', 'course_status_changed'
          );
        end if;
      end;
      end if;
    end;
  end if;

  -- NEGATIVE: suspended or unauthorized learner cannot continue
  if v_blocked is null or v_platform_course is null then
    insert into v7_authz_results values (
      'blocked_learner_cannot_continue', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    perform set_config('request.jwt.claim.sub', v_blocked::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config(
      'request.jwt.claims',
      json_build_object('sub', v_blocked::text, 'role', 'authenticated')::text,
      true
    );
    if auth.uid() is distinct from v_blocked then
      insert into v7_authz_results values (
        'blocked_learner_cannot_continue', 'FAIL', 'auth_uid_did_not_switch'
      );
    else
    v_catalog := public.list_academy_learner_studio_courses();
    if v_seller_course is not null then
      if v_seller_course_hidden then
        update public.academy_studio_courses
        set title = 'Academy seller access probe'
        where id = v_seller_course;
        v_catalog := public.list_academy_learner_studio_courses();
      end if;
      v_enroll := public.enroll_academy_studio_course(v_seller_course);
      if v_seller_module is not null then
        v_progress := public.record_academy_studio_lesson_progress(v_seller_course, v_seller_module);
      else
        v_progress := jsonb_build_object('error', 'course_unavailable');
      end if;
      v_complete := public.complete_academy_studio_course(v_seller_course);
      select coalesce(progress_pct, 0) into v_progress_before
      from public.academy_studio_course_progress
      where course_id = v_seller_course and user_id = v_blocked;
      select coalesce(progress_pct, 0) into v_progress_after
      from public.academy_studio_course_progress
      where course_id = v_seller_course and user_id = v_blocked;
      if not exists (
           select 1
           from jsonb_array_elements(coalesce(v_catalog->'courses', '[]'::jsonb)) c
           where c->>'id' = v_seller_course::text
         )
         and coalesce(v_enroll->>'error', '') = 'course_unavailable'
         and coalesce(v_progress->>'error', '') in ('course_unavailable', 'not_enrolled')
         and coalesce(v_complete->>'error', '') in ('course_unavailable', 'not_enrolled')
         and coalesce(v_progress_after, 0) = coalesce(v_progress_before, 0)
         and public._academy_studio_user_may_access(v_seller_course, v_blocked) is not true then
        insert into v7_authz_results values (
          'blocked_learner_cannot_continue', 'PASS', 'seller_course_denied_and_writes_rejected'
        );
      else
        insert into v7_authz_results values (
          'blocked_learner_cannot_continue', 'FAIL', 'blocked_learner_retained_seller_access'
        );
      end if;
      if v_seller_course_hidden then
        update public.academy_studio_courses
        set title = v_seller_course_title
        where id = v_seller_course;
      end if;
    else
      insert into v7_authz_results values (
        'blocked_learner_cannot_continue', 'FAIL', 'required_staging_fixture_unavailable'
      );
    end if;
    end if;
  end if;

  -- POSITIVE: active organization membership remains an org member
  if v_active_user is null or v_active_org is null then
    insert into v7_authz_results values (
      'active_membership_grants_org_access', 'FAIL', 'required_staging_fixture_unavailable'
    );
  elsif public._academy_studio_user_is_org_member(v_active_user, v_active_org) then
    insert into v7_authz_results values (
      'active_membership_grants_org_access', 'PASS', 'active_membership_is_org_member'
    );
  else
    insert into v7_authz_results values (
      'active_membership_grants_org_access', 'FAIL', 'active_membership_not_treated_as_member'
    );
  end if;

  -- NEGATIVE: legal non-active organization membership does not grant tenant access
  if v_inactive_user is not null and v_inactive_org is not null
     and public._academy_studio_user_is_org_member(v_inactive_user, v_inactive_org) then
    insert into v7_authz_results values (
      'inactive_membership_denied', 'FAIL', 'non_active_membership_treated_as_active'
    );
  elsif v_active_user is null or v_active_org is null then
    if v_inactive_user is not null and v_inactive_org is not null
       and public._academy_studio_user_is_org_member(v_inactive_user, v_inactive_org) is not true then
      insert into v7_authz_results values (
        'inactive_membership_denied', 'PASS', 'existing_non_active_membership_not_an_org_member'
      );
    else
      insert into v7_authz_results values (
        'inactive_membership_denied', 'FAIL', 'required_staging_fixture_unavailable'
      );
    end if;
  else
    foreach v_org_status in array array['invited', 'suspended', 'removed']
    loop
      v_inactive_ok := false;
      begin
        update public.organization_users ou
        set status = v_org_status
        from public.users u
        where ou.user_id = u.id
          and u.auth_user_id = v_active_user
          and ou.organization_id = v_active_org
          and ou.status = 'active';
        select ou.status into v_readback
        from public.organization_users ou
        join public.users u on u.id = ou.user_id
        where u.auth_user_id = v_active_user
          and ou.organization_id = v_active_org
        limit 1;
        v_inactive_ok := v_readback is not distinct from v_org_status
          and public._academy_studio_user_is_org_member(v_active_user, v_active_org) is not true;
        raise exception 'v7_authz_rollback_inactive' using errcode = 'P0001';
      exception
        when others then
          if sqlerrm <> 'v7_authz_rollback_inactive' or v_inactive_ok is not true then
            v_inactive_all_ok := false;
          end if;
      end;
      if public._academy_studio_user_is_org_member(v_active_user, v_active_org) is not true then
        v_inactive_all_ok := false;
      end if;
    end loop;
    if v_inactive_all_ok then
      insert into v7_authz_results values (
        'inactive_membership_denied', 'PASS', 'legal_invited_suspended_removed_denied'
      );
    else
      insert into v7_authz_results values (
        'inactive_membership_denied', 'FAIL', 'non_active_membership_treated_as_active'
      );
    end if;
  end if;

  -- POSITIVE: approved mapped seller can access the seller course
  if v_mapped_learner is null or v_mapped_users_id is null or v_seller_course is null then
    insert into v7_authz_results values (
      'approved_seller_can_access_seller_course', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      select status into v_orig_csp
      from public.csp_partner_profiles
      where auth_user_id = v_mapped_learner;
      if v_seller_course_hidden then
        update public.academy_studio_courses
        set title = 'Academy seller access probe'
        where id = v_seller_course;
      end if;
      update public.csp_partner_profiles
      set status = 'approved'
      where auth_user_id = v_mapped_learner;
      select status into v_readback
      from public.csp_partner_profiles
      where auth_user_id = v_mapped_learner;
      perform set_config('request.jwt.claim.sub', v_mapped_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_mapped_learner::text, 'role', 'authenticated')::text,
        true
      );
      v_catalog := public.list_academy_learner_studio_courses();
      v_approved_ok := v_readback is not distinct from 'approved'
        and auth.uid() is not distinct from v_mapped_learner
        and public._ast284_current_user_id() is not distinct from v_mapped_users_id
        and public._academy_studio_user_aipify_seller(v_mapped_learner) is true
        and public._academy_studio_user_may_access(v_seller_course, v_mapped_learner) is true
        and exists (
          select 1
          from jsonb_array_elements(coalesce(v_catalog->'courses', '[]'::jsonb)) c
          where c->>'id' = v_seller_course::text
        );
      raise exception 'v7_authz_rollback_approved' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_approved' and v_approved_ok then
          insert into v7_authz_results values (
            'approved_seller_can_access_seller_course', 'PASS', 'approved_mapped_seller_course_access'
          );
        else
          insert into v7_authz_results values (
            'approved_seller_can_access_seller_course', 'FAIL', 'approved_mapped_seller_denied'
          );
        end if;
    end;
  end if;

  -- NEGATIVE: every legal persisted pending CSP status cannot open seller-course access
  if v_mapped_learner is null or v_seller_course is null then
    insert into v7_authz_results values (
      'pending_seller_cannot_train', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    foreach v_pending_status in array array['applied', 'registered', 'under_review', 'needs_information']
    loop
      v_pending_ok := false;
      begin
        if v_seller_course_hidden then
          update public.academy_studio_courses
          set title = 'Academy seller access probe'
          where id = v_seller_course;
        end if;
        update public.csp_partner_profiles
        set status = v_pending_status
        where auth_user_id = v_mapped_learner;
        if to_regclass('public.growth_partner_app_profiles') is not null then
          update public.growth_partner_app_profiles
          set partner_status = 'certification_required'
          where auth_user_id = v_mapped_learner;
        end if;
        select status into v_readback
        from public.csp_partner_profiles
        where auth_user_id = v_mapped_learner;
        perform set_config('request.jwt.claim.sub', v_mapped_learner::text, true);
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config(
          'request.jwt.claims',
          json_build_object('sub', v_mapped_learner::text, 'role', 'authenticated')::text,
          true
        );
        v_catalog := public.list_academy_learner_studio_courses();
        v_pending_ok := v_readback is not distinct from v_pending_status
          and auth.uid() is not distinct from v_mapped_learner
          and public._academy_studio_user_aipify_seller(v_mapped_learner) is not true
          and public._academy_studio_user_may_access(v_seller_course, v_mapped_learner) is not true
          and not exists (
            select 1
            from jsonb_array_elements(coalesce(v_catalog->'courses', '[]'::jsonb)) c
            where c->>'id' = v_seller_course::text
          );
        raise exception 'v7_authz_rollback_pending' using errcode = 'P0001';
      exception
        when others then
          if sqlerrm <> 'v7_authz_rollback_pending' or v_pending_ok is not true then
            v_pending_all_ok := false;
          end if;
      end;
    end loop;
    if v_pending_all_ok then
      insert into v7_authz_results values (
        'pending_seller_cannot_train', 'PASS', 'legal_pending_statuses_denied_seller_course'
      );
    else
      insert into v7_authz_results values (
        'pending_seller_cannot_train', 'FAIL', 'pending_status_retained_seller_access'
      );
    end if;
  end if;

  -- NEGATIVE: pending seller cannot enroll, start, progress, or complete a seller studio course
  if v_mapped_learner is null or v_mapped_users_id is null or v_seller_course is null then
    insert into v7_authz_results values (
      'pending_seller_cannot_start_or_complete', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      if v_seller_course_hidden then
        update public.academy_studio_courses
        set title = 'Academy seller access probe'
        where id = v_seller_course;
      end if;
      update public.csp_partner_profiles
      set status = 'applied'
      where auth_user_id = v_mapped_learner;
      if to_regclass('public.growth_partner_app_profiles') is not null then
        update public.growth_partner_app_profiles
        set partner_status = 'certification_required'
        where auth_user_id = v_mapped_learner;
      end if;
      select status into v_readback
      from public.csp_partner_profiles
      where auth_user_id = v_mapped_learner;
      perform set_config('request.jwt.claim.sub', v_mapped_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_mapped_learner::text, 'role', 'authenticated')::text,
        true
      );
      select count(*) into v_certs_before
      from public.academy_studio_certifications
      where course_id = v_seller_course
        and user_id in (v_mapped_learner, v_mapped_users_id);
      select coalesce(progress_pct, 0) into v_progress_before
      from public.academy_studio_course_progress
      where course_id = v_seller_course
        and user_id in (v_mapped_learner, v_mapped_users_id);
      v_enroll := public.enroll_academy_studio_course(v_seller_course);
      if v_seller_module is not null then
        v_progress := public.record_academy_studio_lesson_progress(v_seller_course, v_seller_module);
      else
        v_progress := jsonb_build_object('error', 'course_unavailable');
      end if;
      v_complete := public.complete_academy_studio_course(v_seller_course);
      v_start := public.record_academy_studio_action(
        'start_course',
        jsonb_build_object('course_id', v_seller_course)
      );
      v_complete_action := public.record_academy_studio_action(
        'complete_assessment',
        jsonb_build_object('course_id', v_seller_course, 'score', 100)
      );
      select count(*) into v_certs_after
      from public.academy_studio_certifications
      where course_id = v_seller_course
        and user_id in (v_mapped_learner, v_mapped_users_id);
      select coalesce(progress_pct, 0) into v_progress_after
      from public.academy_studio_course_progress
      where course_id = v_seller_course
        and user_id in (v_mapped_learner, v_mapped_users_id);
      v_pending_action_ok := v_readback is not distinct from 'applied'
        and auth.uid() is not distinct from v_mapped_learner
        and public._ast284_current_user_id() is not distinct from v_mapped_users_id
        and coalesce(v_enroll->>'error', '') = 'course_unavailable'
        and coalesce(v_progress->>'error', '') in ('course_unavailable', 'not_enrolled')
        and coalesce(v_complete->>'error', '') in ('course_unavailable', 'not_enrolled')
        and coalesce(v_start->>'error', '') = 'course_unavailable'
        and coalesce(v_complete_action->>'error', '') = 'course_unavailable'
        and v_certs_after = v_certs_before
        and coalesce(v_progress_after, 0) = coalesce(v_progress_before, 0);
      raise exception 'v7_authz_rollback_pending_action' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_pending_action' and v_pending_action_ok then
          insert into v7_authz_results values (
            'pending_seller_cannot_start_or_complete', 'PASS', 'pending_status_denied_studio_paths'
          );
        elsif sqlerrm = 'User not found' then
          insert into v7_authz_results values (
            'pending_seller_cannot_start_or_complete', 'FAIL', 'users_mapping_missing_not_pending_denial'
          );
        else
          insert into v7_authz_results values (
            'pending_seller_cannot_start_or_complete', 'FAIL', 'pending_status_retained_studio_action'
          );
        end if;
    end;
  end if;

  -- NEGATIVE: pending seller cannot open the partner Studio center
  if v_mapped_learner is null then
    insert into v7_authz_results values (
      'pending_seller_cannot_open_partner_center', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      update public.csp_partner_profiles
      set status = 'applied'
      where auth_user_id = v_mapped_learner;
      if to_regclass('public.growth_partner_app_profiles') is not null then
        update public.growth_partner_app_profiles
        set partner_status = 'certification_required'
        where auth_user_id = v_mapped_learner;
      end if;
      select status into v_readback
      from public.csp_partner_profiles
      where auth_user_id = v_mapped_learner;
      perform set_config('request.jwt.claim.sub', v_mapped_learner::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_mapped_learner::text, 'role', 'authenticated')::text,
        true
      );
      v_center := public.get_academy_studio_center('partner');
      v_pending_center_ok := v_readback is not distinct from 'applied'
        and auth.uid() is not distinct from v_mapped_learner
        and public._academy_studio_user_company_seller(v_mapped_learner, null) is not true
        and coalesce((v_center->>'has_access')::boolean, false) is not true;
      raise exception 'v7_authz_rollback_pending_center' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_pending_center' and v_pending_center_ok then
          insert into v7_authz_results values (
            'pending_seller_cannot_open_partner_center', 'PASS', 'pending_status_denied_partner_center'
          );
        else
          insert into v7_authz_results values (
            'pending_seller_cannot_open_partner_center', 'FAIL', 'pending_status_opened_partner_center'
          );
        end if;
    end;
  end if;

  -- NEGATIVE: ordinary organization membership does not grant seller-course access
  if v_ordinary_member is null or v_seller_course is null then
    insert into v7_authz_results values (
      'ordinary_member_cannot_access_seller_course', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    if v_seller_course_hidden then
      update public.academy_studio_courses
      set title = 'Academy seller access probe'
      where id = v_seller_course;
    end if;
    v_ordinary_ok := public._academy_studio_user_is_org_member(
        v_ordinary_member,
        public._academy_studio_user_org_id(v_ordinary_member)
      ) is true
      and public._academy_studio_user_aipify_seller(v_ordinary_member) is not true
      and public._academy_studio_user_company_seller(v_ordinary_member, null) is not true
      and public._academy_studio_user_may_access(v_seller_course, v_ordinary_member) is not true;
    if v_seller_course_hidden then
      update public.academy_studio_courses
      set title = v_seller_course_title
      where id = v_seller_course;
    end if;
    if v_ordinary_ok then
      insert into v7_authz_results values (
        'ordinary_member_cannot_access_seller_course', 'PASS', 'org_membership_is_not_seller_eligibility'
      );
    else
      insert into v7_authz_results values (
        'ordinary_member_cannot_access_seller_course', 'FAIL', 'ordinary_member_gained_seller_course'
      );
    end if;
  end if;

  -- POSITIVE: authorized publisher notify, rolled back
  if v_publisher is null or v_platform_course is null then
    insert into v7_authz_results values (
      'publisher_can_notify', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      perform set_config('request.jwt.claim.sub', v_publisher::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_publisher::text, 'role', 'authenticated')::text,
        true
      );
      v_notify := public.notify_academy_course_published(
        v_platform_course, 'ignored-client-title', 'company', '/ignored-client-href'
      );
      v_notify_ok := coalesce((v_notify->>'ok')::boolean, false);
      raise exception 'v7_authz_rollback_notify' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_notify' and v_notify_ok then
          insert into v7_authz_results values (
            'publisher_can_notify', 'PASS', 'publisher_notify_accepted_client_args_ignored'
          );
        else
          insert into v7_authz_results values (
            'publisher_can_notify', 'FAIL', 'publisher_notify_rejected'
          );
        end if;
    end;
  end if;

  -- NEGATIVE/POSITIVE: notify is idempotent for the same published course
  if v_publisher is null or v_platform_course is null then
    insert into v7_authz_results values (
      'notify_deduplicates', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      perform set_config('request.jwt.claim.sub', v_publisher::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_publisher::text, 'role', 'authenticated')::text,
        true
      );
      select count(*) into v_before from public.presence_notifications
      where event_type = 'academy_course_published'
        and archived_at is null
        and metadata->>'course_id' = v_platform_course::text;
      v_notify := public.notify_academy_course_published(
        v_platform_course, 'ignored', 'platform', '/ignored'
      );
      select count(*) into v_mid from public.presence_notifications
      where event_type = 'academy_course_published'
        and archived_at is null
        and metadata->>'course_id' = v_platform_course::text;
      v_notify_again := public.notify_academy_course_published(
        v_platform_course, 'ignored', 'platform', '/ignored'
      );
      select count(*) into v_after from public.presence_notifications
      where event_type = 'academy_course_published'
        and archived_at is null
        and metadata->>'course_id' = v_platform_course::text;
      v_dedupe_ok := coalesce((v_notify->>'ok')::boolean, false)
        and coalesce((v_notify_again->>'ok')::boolean, false)
        and coalesce((v_notify_again->>'recipient_count')::integer, -1) = 0
        and v_mid >= v_before
        and v_after = v_mid;
      raise exception 'v7_authz_rollback_dedupe' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_dedupe' and v_dedupe_ok then
          insert into v7_authz_results values (
            'notify_deduplicates', 'PASS', 'second_notify_inserted_no_duplicate_rows'
          );
        else
          insert into v7_authz_results values (
            'notify_deduplicates', 'FAIL', 'duplicate_notify_rows_or_second_write'
          );
        end if;
    end;
  end if;

  -- NEGATIVE: ineligible caller does not receive academy publication notifications
  if v_blocked is null then
    insert into v7_authz_results values (
      'ineligible_notification_hidden', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    perform set_config('request.jwt.claim.sub', v_blocked::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config(
      'request.jwt.claims',
      json_build_object('sub', v_blocked::text, 'role', 'authenticated')::text,
      true
    );
    v_list := public.list_presence_notifications(50, false);
    if exists (
      select 1
      from jsonb_array_elements(coalesce(v_list->'notifications', '[]'::jsonb)) n
      where n->>'event_type' = 'academy_course_published'
        and (
          nullif(n->'metadata'->>'course_id', '') is null
          or public._academy_studio_user_may_access((n->'metadata'->>'course_id')::uuid, v_blocked) is not true
        )
    ) then
      insert into v7_authz_results values (
        'ineligible_notification_hidden', 'FAIL', 'ineligible_caller_saw_academy_notification'
      );
    elsif exists (
      select 1
      from jsonb_array_elements(coalesce(public.list_presence_notification_inbox('all', 50, 0)->'notifications', '[]'::jsonb)) n
      where n->>'event_type' = 'academy_course_published'
        and (
          nullif(n->'metadata'->>'course_id', '') is null
          or public._academy_studio_user_may_access((n->'metadata'->>'course_id')::uuid, v_blocked) is not true
        )
    ) then
      insert into v7_authz_results values (
        'ineligible_notification_hidden', 'FAIL', 'ineligible_caller_saw_academy_inbox_notification'
      );
    else
      insert into v7_authz_results values (
        'ineligible_notification_hidden', 'PASS', 'academy_notifications_hidden_from_ineligible_caller'
      );
    end if;
  end if;

  -- POSITIVE: eligible learner catalog/enroll while access remains true, rolled back
  if v_eligible is null or v_platform_course is null then
    insert into v7_authz_results values (
      'eligible_learner_can_enroll', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      perform set_config('request.jwt.claim.sub', v_eligible::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_eligible::text, 'role', 'authenticated')::text,
        true
      );
      v_catalog := public.list_academy_learner_studio_courses();
      v_enroll := public.enroll_academy_studio_course(v_platform_course);
      v_enroll_ok := exists (
           select 1
           from jsonb_array_elements(coalesce(v_catalog->'courses', '[]'::jsonb)) c
           where c->>'id' = v_platform_course::text
         )
         and coalesce(v_enroll->>'status', '') = 'in_progress';
      raise exception 'v7_authz_rollback_enroll' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_enroll' and v_enroll_ok then
          insert into v7_authz_results values (
            'eligible_learner_can_enroll', 'PASS', 'eligible_catalog_and_enroll'
          );
        else
          insert into v7_authz_results values (
            'eligible_learner_can_enroll', 'FAIL', 'eligible_learner_denied'
          );
        end if;
    end;
  end if;

  -- POSITIVE: company publisher remains inside own tenant
  if v_company_admin is null or v_company_course is null then
    insert into v7_authz_results values (
      'company_admin_own_tenant_write', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      perform set_config('request.jwt.claim.sub', v_company_admin::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_company_admin::text, 'role', 'authenticated')::text,
        true
      );
      if auth.uid() is distinct from v_company_admin then
        raise exception 'v7_authz_jwt_not_switched' using errcode = 'P0001';
      end if;
      perform public._academy_studio_require_course_write(v_company_course);
      insert into v7_authz_results values (
        'company_admin_own_tenant_write', 'PASS', 'issuer_admin_authorized_for_own_course'
      );
    exception when others then
      insert into v7_authz_results values (
        'company_admin_own_tenant_write', 'FAIL', 'issuer_admin_denied_own_course'
      );
    end;
  end if;

  -- NEGATIVE: company administrator cannot update another tenant course
  if v_admin_out is null or v_company_course is null then
    insert into v7_authz_results values (
      'company_admin_cannot_update_other_tenant_course', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    select title into v_title from public.academy_studio_courses where id = v_company_course;
    begin
      perform set_config('request.jwt.claim.sub', v_admin_out::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config(
        'request.jwt.claims',
        json_build_object('sub', v_admin_out::text, 'role', 'authenticated')::text,
        true
      );
      if auth.uid() is distinct from v_admin_out then
        raise exception 'v7_authz_jwt_not_switched' using errcode = 'P0001';
      end if;
      begin
        perform public.record_academy_studio_action(
          'update_course',
          jsonb_build_object('course_id', v_company_course, 'title', 'cross-tenant-probe')
        );
        v_cross_action_ok := false;
      exception when others then
        v_cross_action_ok := (select title from public.academy_studio_courses where id = v_company_course) = v_title;
      end;
      raise exception 'v7_authz_rollback_cross_action' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_cross_action' and v_cross_action_ok then
          insert into v7_authz_results values (
            'company_admin_cannot_update_other_tenant_course', 'PASS', 'cross_tenant_studio_update_rejected'
          );
        else
          insert into v7_authz_results values (
            'company_admin_cannot_update_other_tenant_course', 'FAIL', 'cross_tenant_studio_update_succeeded'
          );
        end if;
    end;
  end if;

  -- POSITIVE: blocked Aipify seller status does not disable merchant-seller membership
  if v_company_seller is null then
    insert into v7_authz_results values (
      'blocked_aipify_keeps_merchant_seller_membership', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      if to_regclass('public.csp_partner_profiles') is not null then
        update public.csp_partner_profiles
        set status = 'suspended'
        where auth_user_id = v_company_seller;
      end if;
      if to_regclass('public.growth_partner_app_profiles') is not null then
        update public.growth_partner_app_profiles
        set partner_status = 'suspended'
        where auth_user_id = v_company_seller;
      end if;
      v_independent_ok := public._academy_studio_user_company_seller(v_company_seller, null) is true
        and public._academy_studio_user_aipify_seller(v_company_seller) is not true;
      raise exception 'v7_authz_rollback_independent_membership' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_independent_membership' and v_independent_ok then
          insert into v7_authz_results values (
            'blocked_aipify_keeps_merchant_seller_membership', 'PASS', 'merchant_membership_independent_of_aipify_block'
          );
        else
          insert into v7_authz_results values (
            'blocked_aipify_keeps_merchant_seller_membership', 'FAIL', 'aipify_block_disabled_merchant_membership'
          );
        end if;
    end;
  end if;

  -- POSITIVE: pending Aipify seller status does not disable merchant-seller membership
  if v_company_seller is null then
    insert into v7_authz_results values (
      'pending_aipify_keeps_merchant_seller_membership', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      if to_regclass('public.csp_partner_profiles') is not null then
        update public.csp_partner_profiles
        set status = 'applied'
        where auth_user_id = v_company_seller;
      end if;
      if to_regclass('public.growth_partner_app_profiles') is not null then
        update public.growth_partner_app_profiles
        set partner_status = 'certification_required'
        where auth_user_id = v_company_seller;
      end if;
      v_pending_independent_ok := public._academy_studio_user_company_seller(v_company_seller, null) is true
        and public._academy_studio_user_aipify_seller(v_company_seller) is not true;
      raise exception 'v7_authz_rollback_pending_independent' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_pending_independent' and v_pending_independent_ok then
          insert into v7_authz_results values (
            'pending_aipify_keeps_merchant_seller_membership', 'PASS', 'merchant_membership_independent_of_aipify_pending'
          );
        else
          insert into v7_authz_results values (
            'pending_aipify_keeps_merchant_seller_membership', 'FAIL', 'aipify_pending_disabled_merchant_membership'
          );
        end if;
    end;
  end if;
end
$plan$;

select test_name, outcome, detail
from v7_authz_results
order by test_name;

select
  (select count(*) from public.csp_academy_questions) as csp_questions,
  (select count(*) from public.csp_academy_courses) as csp_courses,
  (select count(*) from public.academy_studio_courses) as studio_courses,
  (select count(*) from public.academy_studio_modules) as studio_modules,
  (select count(*) from public.academy_studio_certifications) as studio_certificates,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'csp_record_academy_attempt'
  ) as exam_attempt_preserved,
  (to_regprocedure('public.get_academy_dashboard()') is not null) as dashboard_preserved,
  (select count(*) from v7_authz_results where outcome = 'PASS') as authz_pass,
  (select count(*) from v7_authz_results where outcome = 'FAIL') as authz_fail,
  (select count(*) from public.csp_partner_profiles where status in ('applied', 'registered', 'under_review', 'needs_information')) as pending_csp_residue,
  (select count(*) from public.organization_users where status in ('invited', 'suspended', 'removed')) as non_active_membership_residue,
  (select count(*) from public.academy_studio_courses where title = 'Academy seller access probe') as probe_title_residue;
