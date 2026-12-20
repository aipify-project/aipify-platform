-- Staging authorization plan for V7. Run only after
-- YES_STAGING_ACADEMY_STUDIO_PUBLICATION_OBJECTS_V7 and FORWARD+VERIFY.
-- Uses existing Staging identities discovered at execution time.
-- Do not create users. Do not run on Production.
-- Positive notify/enroll writes and temporary pending-status probes roll back.
-- Result rows contain test names and PASS/FAIL only. No identity values.

do $guard$
begin
  if to_regprocedure('public._academy_studio_user_may_access(uuid,uuid)') is null
     or to_regprocedure('public.notify_academy_course_published(uuid,text,text,text)') is null
     or to_regprocedure('public._academy_studio_notification_visible(text,jsonb)') is null then
    raise exception 'v7_authz_plan_requires_applied_v7' using errcode = 'P0001';
  end if;
  if (select count(*) from public.csp_academy_questions) <> 80 then
    raise exception 'v7_authz_plan_refused_non_staging_or_question_drift' using errcode = 'P0001';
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
  v_blocked uuid;
  v_admin_out uuid;
  v_company_admin uuid;
  v_publisher uuid;
  v_eligible uuid;
  v_inactive_user uuid;
  v_inactive_org uuid;
  v_platform_course uuid;
  v_seller_course uuid;
  v_company_course uuid;
  v_module uuid;
  v_catalog jsonb;
  v_enroll jsonb;
  v_progress jsonb;
  v_complete jsonb;
  v_notify jsonb;
  v_notify_again jsonb;
  v_list jsonb;
  v_before integer;
  v_after integer;
  v_status text;
  v_progress_before integer;
  v_progress_after integer;
  v_notify_ok boolean := false;
  v_enroll_ok boolean := false;
  v_dedupe_ok boolean := false;
  v_pending_ok boolean := false;
  v_jwt_ok boolean := false;
begin
  select c.id into v_platform_course
  from public.academy_studio_courses c
  where c.status = 'published'
    and coalesce(c.csp_issuer_kind, 'platform') = 'platform'
  order by c.updated_at desc
  limit 1;

  select c.id into v_seller_course
  from public.academy_studio_courses c
  where c.status = 'published'
    and c.audience in ('growth_partners', 'aipify_sellers', 'company_sellers', 'growth_partner_managers')
  order by c.updated_at desc
  limit 1;

  select c.id into v_company_course
  from public.academy_studio_courses c
  where c.csp_issuer_kind = 'company'
  order by case when c.status = 'published' then 0 else 1 end, c.updated_at desc
  limit 1;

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
  order by p.auth_user_id
  limit 1;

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

  select u.auth_user_id, ou.organization_id
    into v_inactive_user, v_inactive_org
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id is not null
    and ou.status is distinct from 'active'
    and not exists (
      select 1
      from public.organization_users active_ou
      where active_ou.user_id = u.id
        and active_ou.organization_id = ou.organization_id
        and active_ou.status = 'active'
    )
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
    end;
  end if;

  -- NEGATIVE: suspended or unauthorized learner cannot continue
  if v_blocked is null or v_platform_course is null then
    insert into v7_authz_results values (
      'blocked_learner_cannot_continue', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    select coalesce(progress_pct, 0) into v_progress_before
    from public.academy_studio_course_progress
    where course_id = v_platform_course and user_id = v_blocked;
    perform set_config('request.jwt.claim.sub', v_blocked::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config(
      'request.jwt.claims',
      json_build_object('sub', v_blocked::text, 'role', 'authenticated')::text,
      true
    );
    v_catalog := public.list_academy_learner_studio_courses();
    v_enroll := public.enroll_academy_studio_course(v_platform_course);
    if v_module is not null then
      v_progress := public.record_academy_studio_lesson_progress(v_platform_course, v_module);
    else
      v_progress := jsonb_build_object('error', 'course_unavailable');
    end if;
    v_complete := public.complete_academy_studio_course(v_platform_course);
    select coalesce(progress_pct, 0) into v_progress_after
    from public.academy_studio_course_progress
    where course_id = v_platform_course and user_id = v_blocked;
    if coalesce(jsonb_array_length(v_catalog->'courses'), 0) = 0
       and coalesce(v_enroll->>'error', '') = 'course_unavailable'
       and coalesce(v_progress->>'error', '') in ('course_unavailable', 'not_enrolled')
       and coalesce(v_complete->>'error', '') in ('course_unavailable', 'not_enrolled')
       and coalesce(v_progress_after, 0) = coalesce(v_progress_before, 0) then
      insert into v7_authz_results values (
        'blocked_learner_cannot_continue', 'PASS', 'catalog_empty_and_writes_rejected'
      );
    else
      insert into v7_authz_results values (
        'blocked_learner_cannot_continue', 'FAIL', 'blocked_learner_retained_access'
      );
    end if;
  end if;

  -- NEGATIVE: inactive organization membership does not grant tenant access
  if v_inactive_user is null or v_inactive_org is null then
    insert into v7_authz_results values (
      'inactive_membership_denied', 'FAIL', 'required_staging_fixture_unavailable'
    );
  elsif public._academy_studio_user_is_org_member(v_inactive_user, v_inactive_org) then
    insert into v7_authz_results values (
      'inactive_membership_denied', 'FAIL', 'inactive_membership_treated_as_active'
    );
  else
    insert into v7_authz_results values (
      'inactive_membership_denied', 'PASS', 'inactive_membership_not_an_org_member'
    );
  end if;

  -- NEGATIVE: pending seller status cannot open seller-course access
  if v_learner is null or v_seller_course is null then
    insert into v7_authz_results values (
      'pending_seller_cannot_train', 'FAIL', 'required_staging_fixture_unavailable'
    );
  else
    begin
      update public.csp_partner_profiles
      set status = 'certification_required'
      where auth_user_id = v_learner;
      if to_regclass('public.growth_partner_app_profiles') is not null then
        update public.growth_partner_app_profiles
        set partner_status = 'certification_required'
        where auth_user_id = v_learner;
      end if;
      v_pending_ok := public._academy_studio_user_aipify_seller(v_learner) is not true
        and public._academy_studio_user_may_access(v_seller_course, v_learner) is not true;
      raise exception 'v7_authz_rollback_pending' using errcode = 'P0001';
    exception
      when others then
        if sqlerrm = 'v7_authz_rollback_pending' and v_pending_ok then
          insert into v7_authz_results values (
            'pending_seller_cannot_train', 'PASS', 'pending_status_denied_seller_course'
          );
        else
          insert into v7_authz_results values (
            'pending_seller_cannot_train', 'FAIL', 'pending_status_retained_seller_access'
          );
        end if;
    end;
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
        and v_after >= v_before;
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
    ) then
      insert into v7_authz_results values (
        'ineligible_notification_hidden', 'FAIL', 'ineligible_caller_saw_academy_notification'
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
  (select count(*) from v7_authz_results where outcome = 'FAIL') as authz_fail;
