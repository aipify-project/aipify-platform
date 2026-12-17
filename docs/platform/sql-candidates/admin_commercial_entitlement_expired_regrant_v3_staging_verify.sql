-- STAGING VERIFY — expired trial status=active re-grant (v3)
-- Environment: auedugihkduoaikfusqe ONLY
-- Prerequisites: corrected_v2 + expired_regrant_v3 applied on Staging
-- Token: YES_STAGING_ADMIN_COMMERCIAL_ENTITLEMENT_EXPIRED_REGRANT_V3

create or replace function public._admin_commercial_expired_regrant_v3_staging_verify()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_admin uuid := gen_random_uuid();
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_pwd text := extensions.crypt('admin-regrant-v3-x', extensions.gen_salt('bf'));
  v_org uuid := gen_random_uuid();
  v_slug text := 'aipify-stg-regrant-v3-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  v_r jsonb;
  v_first_id uuid;
  v_second_id uuid;
  v_reconciled int;
  v_active_count int;
  v_expired_count int;
  v_pass int := 0;
  v_fail int := 0;
  v_results jsonb := '[]'::jsonb;
  v_trial_end timestamptz := now() + interval '7 days';
begin
  if to_regprocedure('public._admin_commercial_reconcile_expired_active_entitlements(uuid,text)') is null then
    return jsonb_build_object('ok', false, 'error', 'reconcile_helper_missing');
  end if;
  if to_regprocedure('public.admin_provision_commercial_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') is null then
    return jsonb_build_object('ok', false, 'error', 'provision_rpc_missing');
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values (
    v_inst, v_admin, 'authenticated', 'authenticated',
    'admin-regrant-v3-' || v_admin::text || '@example.com', v_pwd,
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );
  insert into public.platform_admins (auth_user_id, role)
  values (v_admin, 'platform_support');

  insert into public.customers (id, company_name, status, environment_type, slug, created_at, updated_at)
  values (v_org, 'Staging Regrant V3', 'active', 'staging', v_slug, now(), now());
  insert into public.organizations (id, name, slug, status, created_at, updated_at)
  values (v_org, 'Staging Regrant V3', v_slug, 'active', now(), now());

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  -- Grant initial trial
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift', 'trial', 5, v_trial_end, false,
    'staging v3 initial trial grant for regrant test', 'harness-v3-trial-001'
  );
  v_first_id := (v_r->>'entitlement_id')::uuid;

  if coalesce((v_r->>'ok')::boolean, false) and v_first_id is not null then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T12_initial_trial_grant','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T12_initial_trial_grant','pass',false,'result',v_r
    ));
    v_fail := v_fail + 1;
  end if;

  -- Simulate clock: expires_at passed but status left active (defect condition)
  update public.admin_commercial_product_entitlements
  set expires_at = now() - interval '2 days',
      status = 'active',
      updated_at = now(),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('simulated_stale_active', true)
  where id = v_first_id;

  update public.tenant_modules
  set expires_at = now() - interval '2 days',
      updated_at = now()
  where tenant_id = v_org and module_key = 'kompis_bedrift';

  -- T13: subsequent legitimate trial must succeed after reconcile (not unique-index fail)
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_bedrift', 'trial', 5, now() + interval '14 days', false,
    'staging v3 regrant after expired stale active', 'harness-v3-trial-002'
  );
  v_second_id := (v_r->>'entitlement_id')::uuid;

  select count(*) into v_active_count
  from public.admin_commercial_product_entitlements
  where organization_id = v_org and product_key = 'kompis_bedrift' and status = 'active';

  select count(*) into v_expired_count
  from public.admin_commercial_product_entitlements
  where organization_id = v_org and product_key = 'kompis_bedrift' and status = 'expired'
    and id = v_first_id;

  if coalesce((v_r->>'ok')::boolean, false)
     and v_second_id is not null
     and v_second_id is distinct from v_first_id
     and v_active_count = 1
     and v_expired_count = 1 then
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T13_regrant_after_stale_active_expired','pass',true,
      'first', v_first_id, 'second', v_second_id
    ));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'id','T13_regrant_after_stale_active_expired','pass',false,
      'result', v_r, 'active', v_active_count, 'expired', v_expired_count,
      'first', v_first_id, 'second', v_second_id
    ));
    v_fail := v_fail + 1;
  end if;

  -- T14: history preserved (both entitlement rows exist)
  if exists (select 1 from public.admin_commercial_product_entitlements where id = v_first_id)
     and exists (select 1 from public.admin_commercial_product_entitlements where id = v_second_id) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T14_history_preserved','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','T14_history_preserved','pass',false));
    v_fail := v_fail + 1;
  end if;

  -- Cleanup fixture admin; leave entitlement history for audit (revoke active)
  begin
    update public.admin_commercial_product_entitlements
    set status = 'revoked', updated_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('harness_cleanup', true)
    where organization_id = v_org and status = 'active';
    update public.tenant_modules
    set enabled = false, licensed = false, status = 'disabled', updated_at = now()
    where tenant_id = v_org and module_key = 'kompis_bedrift';
    delete from public.platform_admins where auth_user_id = v_admin;
    update public.organizations set name = left(name || ' [v3 cleaned]', 120) where id = v_org;
  exception when others then
    null;
  end;

  return jsonb_build_object(
    'ok', v_fail = 0,
    'status', 'AIPIFY_ADMIN_COMMERCIAL_EXPIRED_REGRANT_V3_STAGING_VERIFY',
    'passed', v_pass,
    'failed', v_fail,
    'results', v_results
  );
exception when others then
  begin
    delete from public.platform_admins where auth_user_id = v_admin;
  exception when others then null;
  end;
  return jsonb_build_object('ok', false, 'error', SQLERRM, 'results', v_results);
end;
$function$;

revoke all on function public._admin_commercial_expired_regrant_v3_staging_verify()
  from public, anon, authenticated;
grant execute on function public._admin_commercial_expired_regrant_v3_staging_verify()
  to service_role;
