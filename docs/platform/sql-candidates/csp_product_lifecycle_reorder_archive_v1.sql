-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CSP_PRODUCT_LIFECYCLE_REORDER_ARCHIVE_V1
-- Environment: Staging first — auedugihkduoaikfusqe
-- Agent 1 Core contracts for Agent 7 ProductAdminActionsMenu move/archive/delete.
--
-- Adds display_rank on csp_sales_products (central product ordering).
-- Pause/activate remain channel publish_sale toggles (existing).
-- Archive = soft status; delete only when no financial/license references.
-- Never deletes Stripe products/prices. Never deletes commission history.

begin;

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

commit;
