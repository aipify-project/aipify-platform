-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_PRODUCTION_CSP_PRODUCT_LIFECYCLE_SAFE_DELETE_ATOMIC_V5_1
-- Environment: Production Core qbcqoixhrvhnuwphefvw
--
-- ATOMIC: lifecycle reorder/archive + fail-closed safe delete in ONE transaction.
-- Rollback of this step must NEVER restore the insecure delete implementation.

begin;

-- ===== lifecycle reorder / archive V1 =====
-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CSP_PRODUCT_LIFECYCLE_REORDER_ARCHIVE_V1
-- Environment: Staging first — auedugihkduoaikfusqe
-- Agent 1 Core contracts for Agent 7 ProductAdminActionsMenu move/archive/delete.
--
-- Adds display_rank on csp_sales_products (central product ordering).
-- Pause/activate remain channel publish_sale toggles (existing).
-- Archive = soft status; delete only when no financial/license references.
-- Never deletes Stripe products/prices. Never deletes commission history.
alter table public.csp_sales_products
  add column if not exists display_rank integer not null default 0;

alter table public.csp_sales_products
  add column if not exists lifecycle_status text not null default 'active';

do $chk$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'csp_sales_products_lifecycle_status_chk'
  ) then
    alter table public.csp_sales_products
      add constraint csp_sales_products_lifecycle_status_chk
      check (lifecycle_status in ('active', 'paused', 'archived'));
  end if;
end;
$chk$;

create index if not exists csp_sales_products_display_rank_idx
  on public.csp_sales_products (display_rank, product_key);

-- Seed ranks from current product_key order where still 0
with ranked as (
  select id, row_number() over (order by product_key) * 10 as r
  from public.csp_sales_products
  where display_rank = 0
)
update public.csp_sales_products p
set display_rank = ranked.r
from ranked
where p.id = ranked.id;

create or replace function public.admin_reorder_csp_sales_product(
  p_product_key text,
  p_direction text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_key text := lower(trim(coalesce(p_product_key, '')));
  v_dir text := lower(trim(coalesce(p_direction, '')));
  v_idem text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_rank int;
  v_swap_id uuid;
  v_swap_rank int;
  v_id uuid;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;
  if v_key = '' or v_dir not in ('up', 'down') then
    raise exception 'invalid_reorder_args';
  end if;
  if v_idem is null or char_length(v_idem) < 8 then
    raise exception 'idempotency_required';
  end if;

  select id, display_rank into v_id, v_rank
  from public.csp_sales_products
  where product_key = v_key
  for update;
  if v_id is null then
    return jsonb_build_object('ok', false, 'error', 'product_not_found');
  end if;

  if v_dir = 'up' then
    select id, display_rank into v_swap_id, v_swap_rank
    from public.csp_sales_products
    where display_rank < v_rank
      and lifecycle_status <> 'archived'
    order by display_rank desc
    limit 1
    for update;
  else
    select id, display_rank into v_swap_id, v_swap_rank
    from public.csp_sales_products
    where display_rank > v_rank
      and lifecycle_status <> 'archived'
    order by display_rank asc
    limit 1
    for update;
  end if;

  if v_swap_id is null then
    return jsonb_build_object('ok', true, 'unchanged', true, 'product_key', v_key, 'display_rank', v_rank);
  end if;

  update public.csp_sales_products set display_rank = v_swap_rank, updated_at = now() where id = v_id;
  update public.csp_sales_products set display_rank = v_rank, updated_at = now() where id = v_swap_id;

  return jsonb_build_object(
    'ok', true,
    'product_key', v_key,
    'display_rank', v_swap_rank,
    'swapped_with', v_swap_id
  );
end;
$function$;

create or replace function public.admin_set_csp_sales_product_lifecycle(
  p_product_key text,
  p_lifecycle_status text,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_key text := lower(trim(coalesce(p_product_key, '')));
  v_status text := lower(trim(coalesce(p_lifecycle_status, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_idem text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_row public.csp_sales_products%rowtype;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;
  if v_status not in ('active', 'paused', 'archived') then
    raise exception 'lifecycle_unsupported';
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

  update public.csp_sales_products
  set lifecycle_status = v_status,
      -- Pause also closes SALE channel for new sales; archive keeps history, closes channels
      publish_sale = case when v_status = 'active' then publish_sale else false end,
      master_active = case when v_status = 'archived' then false else master_active end,
      updated_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'product_key', v_key,
    'lifecycle_status', v_status,
    'publish_sale', (select publish_sale from public.csp_sales_products where id = v_row.id)
  );
end;
$function$;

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

  -- Block delete when financial or license references exist
  begin
    select count(*) into v_refs from public.csp_qualified_sales qs
    where qs.product_id = v_row.id;
  exception when undefined_table or undefined_column then
    v_refs := 0;
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_financial_references', 'refs', v_refs);
  end if;

  begin
    select count(*) into v_refs
    from public.csp_variant_commission_rate_versions r
    where r.product_id = v_row.id;
  exception when undefined_table then
    v_refs := 0;
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_commission_history', 'refs', v_refs);
  end if;

  begin
    select count(*) into v_refs
    from public.admin_commercial_product_entitlements e
    where e.product_key = v_key;
  exception when undefined_table then
    v_refs := 0;
  end;
  if v_refs > 0 then
    return jsonb_build_object('ok', false, 'error', 'has_entitlement_history', 'refs', v_refs);
  end if;

  -- Safe unused draft only — hard delete product row; never touch Stripe
  delete from public.csp_product_variant_prices where product_key = v_key;
  delete from public.csp_product_variants where product_key = v_key;
  delete from public.csp_sales_products where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'deleted', true,
    'product_key', v_key,
    'stripe_untouched', true
  );
end;
$function$;

revoke all on function public.admin_reorder_csp_sales_product(text, text, text) from public, anon;
grant execute on function public.admin_reorder_csp_sales_product(text, text, text) to authenticated;

revoke all on function public.admin_set_csp_sales_product_lifecycle(text, text, text, text) from public, anon;
grant execute on function public.admin_set_csp_sales_product_lifecycle(text, text, text, text) to authenticated;

revoke all on function public.admin_delete_csp_sales_product_if_safe(text, text, text, boolean) from public, anon;
grant execute on function public.admin_delete_csp_sales_product_if_safe(text, text, text, boolean) to authenticated;

-- ===== safe delete fail-closed V4 =====
-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CSP_PRODUCT_LIFECYCLE_SAFE_DELETE_FAIL_CLOSED_V4
-- Environment: Staging first — auedugihkduoaikfusqe
--
-- Corrects admin_delete_csp_sales_product_if_safe:
-- 1) Only unused unpublished drafts may be hard-deleted.
-- 2) Active / published / historically referenced products are blocked.
-- 3) Missing reference-check tables fail CLOSED (never treat as zero refs).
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
