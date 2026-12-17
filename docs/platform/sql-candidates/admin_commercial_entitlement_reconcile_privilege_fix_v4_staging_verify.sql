-- Staging verify: ordinary authenticated must NOT execute reconcile helper.
-- Token: YES_STAGING_ADMIN_COMMERCIAL_ENTITLEMENT_RECONCILE_PRIVILEGE_FIX_V4

create or replace function public._admin_commercial_reconcile_privilege_fix_v4_staging_verify()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_results jsonb := '[]'::jsonb;
  v_tenant uuid := gen_random_uuid();
  v_pwd text := extensions.crypt('ent-priv-v4-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_has_grant boolean;
  v_ok boolean;
  v_err text;
begin
  -- Privilege matrix: authenticated must not have EXECUTE
  select exists (
    select 1
    from information_schema.role_routine_grants g
    where g.routine_schema = 'public'
      and g.routine_name = '_admin_commercial_reconcile_expired_active_entitlements'
      and g.grantee in ('authenticated', 'anon', 'public')
      and g.privilege_type = 'EXECUTE'
  ) into v_has_grant;

  v_ok := v_has_grant is false;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'reconcile_not_granted_to_authenticated',
    'ok', v_ok,
    'has_grant', v_has_grant
  ));

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values (
    v_inst, v_tenant, 'authenticated', 'authenticated',
    'ent-priv-v4-' || v_tenant::text || '@example.com', v_pwd,
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );

  -- Simulate authenticated call via SET ROLE is not available; use has_function_privilege
  v_ok := not has_function_privilege(
    'authenticated',
    'public._admin_commercial_reconcile_expired_active_entitlements(uuid,text)',
    'execute'
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'authenticated_lacks_execute_privilege',
    'ok', v_ok
  ));

  -- Platform admin provision path still exists
  v_ok := to_regprocedure('public.admin_provision_product_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') is not null;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'admin_provision_still_present',
    'ok', v_ok
  ));

  return jsonb_build_object(
    'ok', (select bool_and(coalesce((e->>'ok')::boolean, false)) from jsonb_array_elements(v_results) e),
    'passed', (select count(*) from jsonb_array_elements(v_results) e where coalesce((e->>'ok')::boolean, false)),
    'failed', (select count(*) from jsonb_array_elements(v_results) e where not coalesce((e->>'ok')::boolean, false)),
    'results', v_results,
    'note', coalesce(v_err, 'privilege_matrix_only')
  );
end;
$$;

revoke all on function public._admin_commercial_reconcile_privilege_fix_v4_staging_verify()
  from public, anon, authenticated;
grant execute on function public._admin_commercial_reconcile_privilege_fix_v4_staging_verify()
  to service_role;
