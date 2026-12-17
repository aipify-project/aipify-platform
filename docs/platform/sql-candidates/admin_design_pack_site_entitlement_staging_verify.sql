-- STAGING FUNCTIONAL VERIFY — Design Pack site scope / expiry / revoke
-- Environment: auedugihkduoaikfusqe ONLY — never Production
-- Prerequisites:
--   admin_commercial_entitlement_registry_propagation_corrected_v1.sql
--   admin_design_pack_site_entitlement_expiry_revoke_staging_v1.sql
-- Disposable harness only. Cleans up after itself.

create or replace function public._admin_design_pack_site_staging_verify()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_admin uuid := gen_random_uuid();
  v_inst_auth uuid := '00000000-0000-0000-0000-000000000000';
  v_pwd text := extensions.crypt('design-pack-harness-x', extensions.gen_salt('bf'));
  v_org uuid;
  v_install uuid := gen_random_uuid();
  v_foreign_install uuid := gen_random_uuid();
  v_slug text := 'aipify-stg-design-pack-harness-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  v_r jsonb;
  v_status text;
  v_expires timestamptz;
  v_pass int := 0;
  v_fail int := 0;
  v_results jsonb := '[]'::jsonb;
begin
  if to_regclass('public.admin_commercial_site_entitlements') is null
     or to_regprocedure('public.admin_provision_design_pack_site_entitlement(uuid,uuid,text,text,text,text,boolean,timestamptz)') is null
     or to_regprocedure('public.admin_revoke_design_pack_site_entitlement(uuid,uuid,text,text,boolean)') is null then
    return jsonb_build_object('ok', false, 'error', 'verify_blocked_missing_design_pack_writers');
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values (
    v_inst_auth, v_admin, 'authenticated', 'authenticated',
    'design-pack-' || v_admin::text || '@example.com', v_pwd,
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );

  insert into public.platform_admins (auth_user_id, role)
  values (v_admin, 'platform_support');

  v_org := gen_random_uuid();
  insert into public.customers (id, company_name, status, environment_type, slug, created_at, updated_at)
  values (v_org, 'Staging Design Pack Harness', 'active', 'staging', v_slug, now(), now());
  insert into public.organizations (id, name, slug, status, created_at, updated_at)
  values (v_org, 'Staging Design Pack Harness', v_slug, 'active', now(), now());

  -- Installations: customer_id = organization_id (primary Design Pack ownership match)
  insert into public.installations (id, customer_id, site_url, status, environment_type)
  values
    (v_install, v_org, 'https://design-pack-harness.example', 'active', 'customer'),
    (v_foreign_install, gen_random_uuid(), 'https://foreign-install.example', 'active', 'customer');

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  -- DP01: requires active Kompis Web
  begin
    perform public.admin_provision_design_pack_site_entitlement(
      v_org, v_install, 'admin_manual', 'admin_manual',
      'staging design pack without kompis web', 'harness-dp-noweb-001',
      true, now() + interval '14 days'
    );
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP01_requires_kompis_web','pass',false,'error','expected_exception'));
    v_fail := v_fail + 1;
  exception when others then
    if sqlerrm like '%requires_active_kompis_web%' then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP01_requires_kompis_web','pass',true));
      v_pass := v_pass + 1;
    else
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP01_requires_kompis_web','pass',false,'error',sqlerrm));
      v_fail := v_fail + 1;
    end if;
  end;

  -- Grant Kompis Web primary for dependency
  v_r := public.admin_provision_commercial_entitlement(
    v_org, 'kompis_web', 'admin_manual', 1, now() + interval '30 days', false,
    'staging design pack kompis web dependency', 'harness-dp-kompis-web-001'
  );
  if not coalesce((v_r->>'ok')::boolean, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP02_kompis_web_dep','pass',false,'result',v_r));
    v_fail := v_fail + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP02_kompis_web_dep','pass',true));
    v_pass := v_pass + 1;
  end if;

  -- DP03: foreign install rejected
  begin
    perform public.admin_provision_design_pack_site_entitlement(
      v_org, v_foreign_install, 'admin_manual', 'admin_manual',
      'staging design pack foreign install', 'harness-dp-foreign-001',
      true, now() + interval '14 days'
    );
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP03_site_scope_foreign','pass',false,'error','expected_exception'));
    v_fail := v_fail + 1;
  exception when others then
    if sqlerrm like '%install_not_authorized_for_organization%' then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP03_site_scope_foreign','pass',true));
      v_pass := v_pass + 1;
    else
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP03_site_scope_foreign','pass',false,'error',sqlerrm));
      v_fail := v_fail + 1;
    end if;
  end;

  -- DP04: grant with expiry
  v_expires := now() + interval '14 days';
  v_r := public.admin_provision_design_pack_site_entitlement(
    v_org, v_install, 'admin_manual', 'admin_manual',
    'staging design pack site grant with expiry', 'harness-dp-grant-001',
    true, v_expires
  );
  if coalesce((v_r->>'ok')::boolean, false)
     and (v_r->>'installation_id')::uuid = v_install
     and (v_r->>'expires_at') is not null then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP04_grant_with_expiry','pass',true));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP04_grant_with_expiry','pass',false,'result',v_r));
    v_fail := v_fail + 1;
  end if;

  -- DP05: force-expire via short window + expire helper
  update public.admin_commercial_site_entitlements
  set expires_at = now() - interval '1 minute'
  where organization_id = v_org
    and installation_id = v_install
    and product_key = 'design_pack'
    and status = 'active';

  v_r := public.admin_expire_design_pack_site_entitlements();
  select e.status into v_status
  from public.admin_commercial_site_entitlements e
  where e.organization_id = v_org
    and e.installation_id = v_install
    and e.product_key = 'design_pack'
  order by e.created_at desc
  limit 1;

  if coalesce((v_r->>'ok')::boolean, false) and v_status = 'expired' then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP05_expiry','pass',true,'expired_count',v_r->'expired_count'));
    v_pass := v_pass + 1;
  else
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP05_expiry','pass',false,'result',v_r,'status',v_status));
    v_fail := v_fail + 1;
  end if;

  -- DP06: re-grant then revoke (history preserved)
  v_r := public.admin_provision_design_pack_site_entitlement(
    v_org, v_install, 'admin_manual', 'admin_manual',
    'staging design pack regrant for revoke', 'harness-dp-grant-002',
    true, now() + interval '7 days'
  );
  if not coalesce((v_r->>'ok')::boolean, false) then
    v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP06_revoke','pass',false,'step','regrant','result',v_r));
    v_fail := v_fail + 1;
  else
    v_r := public.admin_revoke_design_pack_site_entitlement(
      v_org, v_install,
      'staging design pack revoke proof', 'harness-dp-revoke-001',
      true
    );
    select e.status into v_status
    from public.admin_commercial_site_entitlements e
    where e.organization_id = v_org
      and e.installation_id = v_install
      and e.product_key = 'design_pack'
      and e.idempotency_key = 'harness-dp-grant-002';

    if coalesce((v_r->>'ok')::boolean, false)
       and v_status = 'revoked'
       and exists (
         select 1 from public.admin_commercial_site_entitlements e
         where e.organization_id = v_org and e.product_key = 'design_pack'
       ) then
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP06_revoke','pass',true));
      v_pass := v_pass + 1;
    else
      v_results := v_results || jsonb_build_array(jsonb_build_object('id','DP06_revoke','pass',false,'result',v_r,'status',v_status));
      v_fail := v_fail + 1;
    end if;
  end if;

  -- Cleanup
  delete from public.admin_commercial_site_entitlements where organization_id = v_org;
  delete from public.admin_commercial_product_entitlements where organization_id = v_org;
  delete from public.admin_commercial_provision_audit where organization_id = v_org;
  delete from public.tenant_modules where tenant_id = v_org;
  delete from public.installations where id in (v_install, v_foreign_install);
  delete from public.platform_admins where auth_user_id = v_admin;
  delete from public.organizations where id = v_org;
  delete from public.customers where id = v_org;
  delete from auth.users where id = v_admin;

  return jsonb_build_object(
    'ok', v_fail = 0,
    'pass', v_pass,
    'fail', v_fail,
    'results', v_results
  );
end;
$function$;

revoke all on function public._admin_design_pack_site_staging_verify()
  from public, anon, authenticated;
grant execute on function public._admin_design_pack_site_staging_verify()
  to service_role;

-- Usage (Staging only):
--   select public._admin_design_pack_site_staging_verify();
-- Cleanup:
--   drop function public._admin_design_pack_site_staging_verify();
