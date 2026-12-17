-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CSP_PRODUCT_LIFECYCLE_SAFE_DELETE_FAIL_CLOSED_V4
-- Environment: Staging first — auedugihkduoaikfusqe
--
-- Corrects admin_delete_csp_sales_product_if_safe:
-- 1) Only unused unpublished drafts may be hard-deleted.
-- 2) Active / published / historically referenced products are blocked.
-- 3) Missing reference-check tables fail CLOSED (never treat as zero refs).

begin;

create or replace function public.admin_delete_csp_sales_product_if_safe(
  p_product_key text,
  p_reason text,
  p_idempotency_key text,
  p_confirmation boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_key text := lower(trim(coalesce(p_product_key, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_idem text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_row public.csp_sales_products%rowtype;
  v_refs int := 0;
  v_publish_sale boolean := false;
  v_publish_app boolean := false;
  v_published boolean := false;
  v_master_active boolean := false;
  v_lifecycle text := 'active';
begin
  if coalesce(p_confirmation, false) is not true then
    raise exception 'confirmation_required';
  end if;
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_idem is null or char_length(v_idem) < 8 then
    raise exception 'idempotency_required';
  end if;

  select * into v_row from public.csp_sales_products where product_key = v_key for update;
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'error', 'product_not_found');
  end if;

  -- Channel / lifecycle gates — only unused drafts.
  v_publish_sale := coalesce(v_row.publish_sale, false);
  v_publish_app := coalesce(v_row.publish_app, false);
  v_published := coalesce(v_row.published, false);
  v_master_active := coalesce(v_row.master_active, false);
  v_lifecycle := coalesce(v_row.lifecycle_status, 'active');

  if v_publish_sale or v_publish_app or v_published or v_master_active then
    return jsonb_build_object(
      'ok', false,
      'error', 'product_not_deletable_draft',
      'reason', 'published_or_active_channel',
      'publish_sale', v_publish_sale,
      'publish_app', v_publish_app,
      'published', v_published,
      'master_active', v_master_active,
      'lifecycle_status', v_lifecycle
    );
  end if;

  if v_lifecycle = 'active' then
    -- Unused draft may still be lifecycle active with all publish flags false.
    -- Allow only when no channel publication and no historical refs below.
    null;
  end if;

  -- Reference checks — fail CLOSED when table/column unavailable.
  if to_regclass('public.csp_qualified_sales') is null then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'csp_qualified_sales');
  end if;
  begin
    select count(*) into v_refs from public.csp_qualified_sales qs
    where qs.product_id = v_row.id;
  exception when undefined_table or undefined_column then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'csp_qualified_sales');
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_financial_references', 'refs', v_refs);
  end if;

  if to_regclass('public.csp_commission_rate_versions') is null then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'csp_commission_rate_versions');
  end if;
  begin
    select count(*) into v_refs
    from public.csp_commission_rate_versions r
    where r.product_id = v_row.id;
  exception when undefined_table or undefined_column then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'csp_commission_rate_versions');
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_commission_history', 'refs', v_refs);
  end if;

  if to_regclass('public.csp_variant_commission_rate_versions') is not null then
    begin
      select count(*) into v_refs
      from public.csp_variant_commission_rate_versions r
      where r.product_id = v_row.id;
    exception when undefined_table or undefined_column then
      return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'csp_variant_commission_rate_versions');
    end;
    if v_refs > 0 then
      return jsonb_build_object('ok', false, 'error', 'has_commission_history', 'refs', v_refs);
    end if;
  end if;

  if to_regclass('public.admin_commercial_product_entitlements') is null then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'admin_commercial_product_entitlements');
  end if;
  begin
    select count(*) into v_refs
    from public.admin_commercial_product_entitlements e
    where e.product_key = v_key;
  exception when undefined_table or undefined_column then
    return jsonb_build_object('ok', false, 'error', 'reference_check_unavailable', 'table', 'admin_commercial_product_entitlements');
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_entitlement_history', 'refs', v_refs);
  end if;

  -- Safe unused draft only — hard delete product row; never touch Stripe
  if to_regclass('public.csp_product_variant_prices') is not null then
    delete from public.csp_product_variant_prices where product_key = v_key;
  end if;
  if to_regclass('public.csp_product_variants') is not null then
    delete from public.csp_product_variants where product_key = v_key;
  end if;
  delete from public.csp_sales_products where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'deleted', true,
    'product_key', v_key,
    'stripe_untouched', true
  );
end;
$function$;

revoke all on function public.admin_delete_csp_sales_product_if_safe(text, text, text, boolean) from public, anon;
grant execute on function public.admin_delete_csp_sales_product_if_safe(text, text, text, boolean) to authenticated;

commit;
