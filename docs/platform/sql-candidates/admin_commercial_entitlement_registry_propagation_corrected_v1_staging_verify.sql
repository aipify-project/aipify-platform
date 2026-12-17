-- STAGING FUNCTIONAL VERIFY HARNESS
-- Environment: auedugihkduoaikfusqe ONLY — never Production
-- Prerequisites applied on Staging:
--   admin_commercial_entitlement_registry_propagation_corrected_v1.sql
-- Creates disposable auth + platform_admin + synthetic org; cleans up after.
-- Does NOT touch real customer organizations or Production.

create or replace function public._admin_commercial_registry_propagation_staging_verify()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_admin uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_pwd text := extensions.crypt('admin-grant-harness-x', extensions.gen_salt('bf'));
  v_org uuid;
  v_slug text := 'aipify-stg-admin-grant-harness-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  v_r jsonb;
  v_primary_expires timestamptz;
  v_primary_expires_after timestamptz;
  v_module_enabled boolean;
  v_pass int := 0;
  v_fail int := 0;
  v_results jsonb := '[]'::jsonb;
  v_k text;
  v_keys text[] := array[
    'kompis_web', 'website_kompis', 'kompis_bedrift',
    'faq_space_pack', 'product_space_pack', 'aipify_storage',
    'aipify_booking', 'aipify_rental', 'kompis_bedrift_extra_employee'
  ];
begin
  if to_regclass('public.admin_commercial_product_entitlements') is null
     or to_regprocedure('public.admin_provision_commercial_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') is null then
    return jsonb_build_object('ok', false, 'error', 'verify_blocked_missing_writers');
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (
      v_inst, v_admin, 'authenticated', 'authenticated',
      'admin-grant-' || v_admin::text || '@example.com', v_pwd,
      now(), now(), now(), '{}'::jsonb, '{}'::jsonb
    ),
    (
      v_inst, v_stranger, 'authenticated', 'authenticated',
      'admin-grant-stranger-' || v_stranger::text || '@example.com', v_pwd,
      now(), now(), now(), '{}'::jsonb, '{}'::jsonb
    );

  insert into public.platform_admins (auth_user_id, role)
  values (v_admin, 'platform_support');

  v_org := gen_random_uuid();
  insert into public.customers (id, company_name, status, environment_type, slug, created_at, updated_at)
  values (v_org, 'Staging Admin Grant Harness', 'active', 'staging', v_slug, now(), now());
  insert into public.organizations (id, name, slug, status, created_at, updated_at)
  values (v_org, 'Staging Admin Grant Harness', v_slug, 'active', now(), now());

  -- T01 module map
  begin
    foreach v_k in array v_keys loop
      if public._admin_commercial_module_key(v_k) is null then
        raise exception 'module_key_null:%', v_k;
      end if;
    end loop;
    if public._admin_commercial_module_key('design_pack') is not null then
      raise exception 'design_pack_must_be_unmapped';
    end if;
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T01_module_map','pass',true));
    v_pass := v_pass + 1;
  exception when others then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T01_module_map','pass',false,'error',sqlerrm));
    v_fail := v_fail + 1;
  end;

  -- Impersonate stranger — must be forbidden
  perform set_config('request.jwt.claim.sub', v_stranger::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_stranger::text, 'role', 'authenticated')::text,
    true
  );
  begin
    perform public.admin_provision_commercial_entitlement(
      v_org, 'kompis_bedrift', 'admin_manual', 1, now() + interval '30 days', false,
      'staging harness stranger grant blocked', 'harness-stranger-001'
    );
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T02_non_admin_forbidden','pass',false,'error','expected_forbidden'));
    v_fail := v_fail + 1;
  exception when others then
    if sqlerrm ilike '%forbidden%' then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','T02_non_admin_forbidden','pass',true));
      v_pass := v_pass + 1;
    else
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','T02_non_admin_forbidden','pass',false,'error',sqlerrm));
      v_fail := v_fail + 1;
    end if;
  end;

  -- Impersonate platform admin
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  -- T03 design_pack org fail-closed
  begin
    perform public.admin_provision_commercial_entitlement(
      v_org, 'design_pack', 'admin_manual', null, null, false,
      'staging harness design pack org path', 'harness-dp-org-fail-001'
    );
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T03_design_pack_org_failclosed','pass',false,'error','expected_exception'));
    v_fail := v_fail + 1;
  exception when others then
    if sqlerrm like '%design_pack_site_scope_required%' then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','T03_design_pack_org_failclosed','pass',true));
      v_pass := v_pass + 1;
    else
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','T03_design_pack_org_failclosed','pass',false,'error',sqlerrm));
      v_fail := v_fail + 1;
    end if;
  end;

  -- T04 primary bedrift
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift', 'admin_manual', 5, now() + interval '30 days', false,
    'staging harness primary bedrift grant', 'harness-bedrift-primary-001'
  );
  if coalesce((v_r->>'ok')::boolean, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T04_primary_bedrift','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T04_primary_bedrift','pass',false,'result',v_r));
    v_fail := v_fail + 1;
  end if;

  select tm.expires_at into v_primary_expires
  from public.tenant_modules tm
  where tm.tenant_id = v_org and tm.module_key = 'kompis_bedrift';

  -- T05 addon must not shorten
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift_extra_employee', 'admin_manual', 2, now() + interval '7 days', false,
    'staging harness extra employee addon', 'harness-bedrift-addon-001'
  );
  select tm.expires_at, (tm.enabled and tm.licensed)
    into v_primary_expires_after, v_module_enabled
  from public.tenant_modules tm
  where tm.tenant_id = v_org and tm.module_key = 'kompis_bedrift';

  if coalesce((v_r->>'ok')::boolean, false)
     and v_primary_expires is not distinct from v_primary_expires_after
     and coalesce(v_module_enabled, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T05_addon_no_shorten','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T05_addon_no_shorten','pass',false,'result',v_r,
      'expires_before',v_primary_expires,'expires_after',v_primary_expires_after
    ));
    v_fail := v_fail + 1;
  end if;

  -- T06 revoke addon keeps primary
  v_r := public.admin_revoke_commercial_product_entitlement(
    v_org, 'kompis_bedrift_extra_employee',
    'staging harness revoke addon only', 'harness-bedrift-addon-revoke-001'
  );
  select (tm.enabled and tm.licensed) into v_module_enabled
  from public.tenant_modules tm
  where tm.tenant_id = v_org and tm.module_key = 'kompis_bedrift';
  if coalesce((v_r->>'ok')::boolean, false) and coalesce(v_module_enabled, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T06_addon_revoke_keeps_primary','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T06_addon_revoke_keeps_primary','pass',false,'result',v_r,'enabled',v_module_enabled
    ));
    v_fail := v_fail + 1;
  end if;

  -- T07 expanded dispatcher key (storage)
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'aipify_storage', 'admin_manual', 1, now() + interval '14 days', false,
    'staging harness storage grant', 'harness-storage-001'
  );
  if coalesce((v_r->>'ok')::boolean, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T07_storage_dispatcher','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T07_storage_dispatcher','pass',false,'result',v_r));
    v_fail := v_fail + 1;
  end if;

  -- T08 booking via dispatcher
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'aipify_booking', 'admin_manual', null, now() + interval '14 days', false,
    'staging harness booking grant', 'harness-booking-001'
  );
  if coalesce((v_r->>'ok')::boolean, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T08_booking_dispatcher','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T08_booking_dispatcher','pass',false,'result',v_r));
    v_fail := v_fail + 1;
  end if;

  -- Cleanup harness artifacts
  delete from public.admin_commercial_product_entitlements where organization_id = v_org;
  delete from public.admin_commercial_provision_audit where organization_id = v_org;
  delete from public.tenant_modules where tenant_id = v_org;
  delete from public.platform_admins where auth_user_id in (v_admin, v_stranger);
  delete from public.organizations where id = v_org;
  delete from public.customers where id = v_org;
  delete from auth.users where id in (v_admin, v_stranger);

  return jsonb_build_object(
    'ok', v_fail = 0,
    'pass', v_pass,
    'fail', v_fail,
    'results', v_results
  );
end;
$function$;

revoke all on function public._admin_commercial_registry_propagation_staging_verify()
  from public, anon, authenticated;
grant execute on function public._admin_commercial_registry_propagation_staging_verify()
  to service_role;

-- Usage (Staging only):
--   select public._admin_commercial_registry_propagation_staging_verify();
-- Cleanup function after evidence captured:
--   drop function public._admin_commercial_registry_propagation_staging_verify();
