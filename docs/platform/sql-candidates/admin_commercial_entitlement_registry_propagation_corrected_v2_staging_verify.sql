-- STAGING VERIFY — corrected_v2 (expiry / effective deps / trial on disabled)
-- Environment: auedugihkduoaikfusqe ONLY
-- Prerequisites: corrected_v1 + corrected_v2 applied on Staging

create or replace function public._admin_commercial_registry_propagation_v2_staging_verify()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_admin uuid := gen_random_uuid();
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_pwd text := extensions.crypt('admin-grant-v2-harness-x', extensions.gen_salt('bf'));
  v_org uuid;
  v_slug text := 'aipify-stg-admin-grant-v2-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  v_r jsonb;
  v_expires timestamptz;
  v_trial_end timestamptz := now() + interval '14 days';
  v_pass int := 0;
  v_fail int := 0;
  v_results jsonb := '[]'::jsonb;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values (
    v_inst, v_admin, 'authenticated', 'authenticated',
    'admin-grant-v2-' || v_admin::text || '@example.com', v_pwd,
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );
  insert into public.platform_admins (auth_user_id, role)
  values (v_admin, 'platform_support');

  v_org := gen_random_uuid();
  insert into public.customers (id, company_name, status, environment_type, slug, created_at, updated_at)
  values (v_org, 'Staging Admin Grant V2', 'active', 'staging', v_slug, now(), now());
  insert into public.organizations (id, name, slug, status, created_at, updated_at)
  values (v_org, 'Staging Admin Grant V2', v_slug, 'active', now(), now());

  -- Disabled module with NULL expiry (simulates stale row — NOT lifetime)
  insert into public.tenant_modules (
    tenant_id, module_key, enabled, licensed, status, expires_at, metadata, updated_at
  ) values (
    v_org, 'kompis_bedrift', false, false, 'disabled', null,
    jsonb_build_object('source', 'admin_manual', 'stale', true), now()
  );

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  -- T09: 14-day trial must project bounded expiry onto disabled NULL row
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift', 'trial', 5, v_trial_end, false,
    'staging v2 trial onto disabled null expiry', 'harness-v2-trial-001'
  );
  select tm.expires_at into v_expires
  from public.tenant_modules tm
  where tm.tenant_id = v_org and tm.module_key = 'kompis_bedrift';

  if coalesce((v_r->>'ok')::boolean, false)
     and v_expires is not null
     and abs(extract(epoch from (v_expires - v_trial_end))) < 5 then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T09_trial_expiry_on_disabled_null','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T09_trial_expiry_on_disabled_null','pass',false,'result',v_r,'expires_at',v_expires
    ));
    v_fail := v_fail + 1;
  end if;

  -- T10: expired primary must block extra_employee add-on
  update public.tenant_modules
  set expires_at = now() - interval '1 day',
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('force_expired', true)
  where tenant_id = v_org and module_key = 'kompis_bedrift';

  update public.admin_commercial_product_entitlements
  set expires_at = now() - interval '1 day'
  where organization_id = v_org and product_key = 'kompis_bedrift' and status = 'active';

  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift_extra_employee', 'admin_manual', 1, now() + interval '7 days', false,
    'staging v2 addon against expired primary', 'harness-v2-addon-expired-001'
  );
  if coalesce((v_r->>'ok')::boolean, true) = false
     and coalesce(v_r->>'error', '') in ('primary_dependency_required', 'projection_failed') then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T10_addon_blocked_expired_primary','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T10_addon_blocked_expired_primary','pass',false,'result',v_r
    ));
    v_fail := v_fail + 1;
  end if;

  -- T11: paid lifetime NULL expiry must not be shortened by shorter admin grant attempt
  -- Reset org modules: revoke prior admin bedrift, seed paid lifetime
  update public.admin_commercial_product_entitlements
  set status = 'revoked' where organization_id = v_org and product_key = 'kompis_bedrift';

  update public.tenant_modules
  set enabled = true, licensed = true, status = 'enabled', expires_at = null,
      metadata = jsonb_build_object('source', 'paid_subscription', 'lifetime', 'true')
  where tenant_id = v_org and module_key = 'kompis_bedrift';

  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift', 'admin_manual', 5, now() + interval '14 days', false,
    'staging v2 refuse overwrite paid lifetime', 'harness-v2-paid-block-001'
  );
  select tm.expires_at into v_expires
  from public.tenant_modules tm
  where tm.tenant_id = v_org and tm.module_key = 'kompis_bedrift';

  if coalesce((v_r->>'ok')::boolean, true) = false
     and coalesce(v_r->>'error', '') = 'paid_entitlement_exists'
     and v_expires is null then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T11_paid_lifetime_preserved','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T11_paid_lifetime_preserved','pass',false,'result',v_r,'expires_at',v_expires
    ));
    v_fail := v_fail + 1;
  end if;

  delete from public.admin_commercial_product_entitlements where organization_id = v_org;
  delete from public.admin_commercial_provision_audit where organization_id = v_org;
  delete from public.tenant_modules where tenant_id = v_org;
  delete from public.platform_admins where auth_user_id = v_admin;
  delete from public.organizations where id = v_org;
  delete from public.customers where id = v_org;
  delete from auth.users where id = v_admin;

  return jsonb_build_object('ok', v_fail = 0, 'pass', v_pass, 'fail', v_fail, 'results', v_results);
end;
$function$;

revoke all on function public._admin_commercial_registry_propagation_v2_staging_verify()
  from public, anon, authenticated;
grant execute on function public._admin_commercial_registry_propagation_v2_staging_verify()
  to service_role;
