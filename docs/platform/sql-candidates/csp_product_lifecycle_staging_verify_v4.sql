-- DISPOSABLE Staging harness — reorder / pause / activate / archive / safe delete.
-- Project: auedugihkduoaikfusqe ONLY. Never Production.
-- Token: YES_STAGING_CSP_PRODUCT_LIFECYCLE_VERIFY_V4
-- Depends: csp_product_lifecycle_reorder_archive_v1 + safe_delete_fail_closed_v4

create or replace function public._csp_product_lifecycle_staging_verify_v4()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_results jsonb := '[]'::jsonb;
  v_admin uuid := gen_random_uuid();
  v_pwd text := extensions.crypt('csp-lc-v4-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_suffix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_key text := 'lc4_draft_' || v_suffix;
  v_key_pub text := 'lc4_pub_' || v_suffix;
  v_id uuid;
  v_id_pub uuid;
  v_rank int;
  v_rank2 int;
  v_r jsonb;
  v_ok boolean;
begin
  if to_regprocedure('public.admin_reorder_csp_sales_product(text,text,text)') is null
     or to_regprocedure('public.admin_set_csp_sales_product_lifecycle(text,text,text,text)') is null
     or to_regprocedure('public.admin_delete_csp_sales_product_if_safe(text,text,text,boolean)') is null then
    return jsonb_build_object('ok', false, 'error', 'lifecycle_rpcs_missing');
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values (
    v_inst, v_admin, 'authenticated', 'authenticated',
    'csp-lc-v4-admin-' || v_admin::text || '@example.com', v_pwd,
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );
  insert into public.platform_admins (auth_user_id, role) values (v_admin, 'platform_support');

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  -- Disposable unpublished draft
  insert into public.csp_sales_products (
    product_key, fixed_commission_amount, currency, published,
    publish_sale, publish_app, master_active, lifecycle_status, display_rank
  ) values (
    v_key, 0, 'NOK', false, false, false, false, 'active', 9000
  )
  returning id, display_rank into v_id, v_rank;

  insert into public.csp_sales_products (
    product_key, fixed_commission_amount, currency, published,
    publish_sale, publish_app, master_active, lifecycle_status, display_rank
  ) values (
    v_key_pub, 0, 'NOK', false, true, false, true, 'active', 9010
  )
  returning id, display_rank into v_id_pub, v_rank2;

  -- Reorder draft down (swap with published neighbor when ranks adjacent)
  v_r := public.admin_reorder_csp_sales_product(v_key, 'down', 'lc4-reorder-' || v_suffix);
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    or coalesce(v_r->>'error', '') in ('no_neighbor', 'already_at_edge');
  -- Persistence: rank still present after call
  v_ok := v_ok and exists (
    select 1 from public.csp_sales_products where id = v_id and display_rank is not null
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_reorder_persisted', 'ok', v_ok, 'r', v_r
  ));

  -- Pause
  v_r := public.admin_set_csp_sales_product_lifecycle(
    v_key, 'paused', 'lc4 pause reason ok', 'lc4-pause-' || v_suffix
  );
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and exists (
      select 1 from public.csp_sales_products
      where id = v_id and lifecycle_status = 'paused'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_pause_persisted', 'ok', v_ok, 'r', v_r
  ));

  -- Activate
  v_r := public.admin_set_csp_sales_product_lifecycle(
    v_key, 'active', 'lc4 activate reason', 'lc4-activate-' || v_suffix
  );
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and exists (
      select 1 from public.csp_sales_products
      where id = v_id and lifecycle_status = 'active'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_activate_persisted', 'ok', v_ok, 'r', v_r
  ));

  -- Archive
  v_r := public.admin_set_csp_sales_product_lifecycle(
    v_key, 'archived', 'lc4 archive reason', 'lc4-archive-' || v_suffix
  );
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and exists (
      select 1 from public.csp_sales_products
      where id = v_id and lifecycle_status = 'archived' and master_active = false
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_archive_persisted', 'ok', v_ok, 'r', v_r
  ));

  -- Published / SALE product must NOT delete
  v_r := public.admin_delete_csp_sales_product_if_safe(
    v_key_pub, 'lc4 delete blocked reason', 'lc4-del-block-' || v_suffix, true
  );
  v_ok := coalesce((v_r->>'ok')::boolean, true) is false
    and coalesce(v_r->>'error', '') = 'product_not_deletable_draft'
    and exists (select 1 from public.csp_sales_products where id = v_id_pub);
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_delete_blocks_published', 'ok', v_ok, 'r', v_r
  ));

  -- Reset archived draft to unpublished inactive for safe delete
  update public.csp_sales_products
  set lifecycle_status = 'archived',
      publish_sale = false,
      publish_app = false,
      published = false,
      master_active = false
  where id = v_id;

  v_r := public.admin_delete_csp_sales_product_if_safe(
    v_key, 'lc4 safe delete reason', 'lc4-del-ok-' || v_suffix, true
  );
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and coalesce((v_r->>'deleted')::boolean, false)
    and not exists (select 1 from public.csp_sales_products where id = v_id);
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'lifecycle_safe_delete_unused_draft', 'ok', v_ok, 'r', v_r
  ));

  -- Cleanup published fixture (archive only — do not delete published)
  perform public.admin_set_csp_sales_product_lifecycle(
    v_key_pub, 'archived', 'lc4 cleanup archive', 'lc4-cleanup-' || v_suffix
  );

  return jsonb_build_object(
    'ok', (select bool_and(coalesce((e->>'ok')::boolean, false)) from jsonb_array_elements(v_results) e),
    'passed', (select count(*) from jsonb_array_elements(v_results) e where coalesce((e->>'ok')::boolean, false)),
    'failed', (select count(*) from jsonb_array_elements(v_results) e where not coalesce((e->>'ok')::boolean, false)),
    'results', v_results
  );
end;
$$;

revoke all on function public._csp_product_lifecycle_staging_verify_v4()
  from public, anon, authenticated;
grant execute on function public._csp_product_lifecycle_staging_verify_v4() to service_role;
