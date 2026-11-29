-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_AGENT1_V19_ACTIVATE_MODULE_PROJECTION
-- Environment: Production Core qbcqoixhrvhnuwphefvw (Staging auedugihkduoaikfusqe optional mirror)
--
-- PURPOSE
-- Extend activate_sales_partner_commercial_license_from_payment so every successful
-- paid/idempotent activation also materializes the scoped tenant_modules projection:
--   module_key = sales_partner_commercial
-- License + program remain the authoritative SoR. Module alone must NEVER grant access.
-- Branding Production assert currently still checks is_tenant_module_enabled; Agent 4
-- YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR is complementary (SoR gate), not a substitute
-- for projecting the module for menu/adapters that still read tenant_modules.
--
-- EFFECTS
-- 1) Helper ensure_sales_partner_commercial_module_projection(uuid)
-- 2) Replace activate_sales_partner_commercial_license_from_payment to call helper
--    on both fresh and idempotent payment_ref paths
-- No new licenses, no price changes, no CSP elevation, no Lifetime changes.
--
-- PREFLIGHT (read-only)
--   select count(*) from public.sales_partner_programs p
--   join public.sales_partner_program_licenses l on l.id = p.license_id
--   where p.kind = 'tenant_commercial' and p.active and l.status in ('active','grace_period')
--     and not exists (
--       select 1 from public.tenant_modules tm
--       where tm.tenant_id = p.owner_tenant_id and tm.module_key = 'sales_partner_commercial'
--         and tm.licensed and tm.enabled);
--
-- ROLLBACK
-- Re-apply prior activate function body without module upsert (emergency YES only).
-- Do not delete projected modules on rollback without separate YES.

create or replace function public.ensure_sales_partner_commercial_module_projection(
  p_owner_tenant_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_owner_tenant_id is null then
    return;
  end if;

  -- Only project when authoritative SoR says the tenant has an operational commercial license.
  if not exists (
    select 1
    from public.sales_partner_programs p
    join public.sales_partner_program_licenses l on l.id = p.license_id
    where p.owner_tenant_id = p_owner_tenant_id
      and p.kind = 'tenant_commercial'
      and p.program_key = 'tenant_sales_partner_program'
      and p.active is true
      and l.status in ('active', 'grace_period')
      and (l.expires_at is null or l.expires_at > now())
  ) then
    return;
  end if;

  if to_regclass('public.tenant_modules') is null then
    return;
  end if;

  insert into public.tenant_modules (
    tenant_id, module_key, suite_key, licensed, enabled, status, activated_at, updated_at
  ) values (
    p_owner_tenant_id,
    'sales_partner_commercial',
    'sales_growth',
    true,
    true,
    'enabled',
    now(),
    now()
  )
  on conflict (tenant_id, module_key) do update set
    licensed = true,
    enabled = true,
    status = 'enabled',
    suite_key = coalesce(public.tenant_modules.suite_key, 'sales_growth'),
    activated_at = coalesce(public.tenant_modules.activated_at, now()),
    updated_at = now();
end;
$$;

revoke all on function public.ensure_sales_partner_commercial_module_projection(uuid)
  from public, anon, authenticated;

create or replace function public.activate_sales_partner_commercial_license_from_payment(
  p_owner_tenant_id uuid,
  p_license_level_key text,
  p_payment_ref text,
  p_stripe_price_id text default null,
  p_owner_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(coalesce(p_license_level_key, '')));
  v_pay text := trim(coalesce(p_payment_ref, ''));
  v_stripe text := nullif(trim(coalesce(p_stripe_price_id, '')), '');
  v_level public.sales_partner_license_levels%rowtype;
  v_existing public.sales_partner_paid_license_activations%rowtype;
  v_license public.sales_partner_program_licenses%rowtype;
  v_program public.sales_partner_programs%rowtype;
  v_price public.csp_product_variant_prices%rowtype;
begin
  if p_owner_tenant_id is null then
    raise exception 'owner_tenant_id_required';
  end if;
  if v_pay = '' then
    raise exception 'payment_ref_required';
  end if;
  if v_key = '' then
    raise exception 'license_level_key_required';
  end if;

  select * into v_existing
  from public.sales_partner_paid_license_activations
  where payment_ref = v_pay;
  if found then
    perform public.ensure_sales_partner_commercial_module_projection(p_owner_tenant_id);
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'license_id', v_existing.license_id,
      'program_id', v_existing.program_id,
      'license_level_key', v_existing.license_level_key,
      'module_projected', true
    );
  end if;

  select * into v_level
  from public.sales_partner_license_levels
  where license_level_key = v_key and active;
  if not found then
    raise exception 'license_level_not_found';
  end if;
  if v_level.max_active_sellers is null or v_level.price_amount_major is null or v_level.currency is null then
    raise exception 'license_level_not_checkout_eligible';
  end if;

  if v_stripe is not null then
    select * into v_price
    from public.csp_product_variant_prices
    where product_key = 'sales_partner_commercial'
      and variant_key = v_key
      and billing_interval = 'month'
      and currency = v_level.currency
      and active
      and purchasable
      and provider_price_id = v_stripe;
    if not found then
      raise exception 'stripe_price_not_bound_to_variant';
    end if;
    if v_price.amount_major is distinct from v_level.price_amount_major then
      raise exception 'core_price_mismatch';
    end if;
  end if;

  select l.* into v_license
  from public.sales_partner_program_licenses l
  join public.sales_partner_programs p on p.license_id = l.id
  where l.owner_tenant_id = p_owner_tenant_id
    and p.kind = 'tenant_commercial'
    and p.program_key = 'tenant_sales_partner_program'
  order by l.created_at desc
  limit 1;

  if found then
    update public.sales_partner_program_licenses
    set license_level_key = v_key,
        status = 'active',
        source = 'paid_subscription',
        max_active_sellers = v_level.max_active_sellers,
        expires_at = null,
        updated_at = now()
    where id = v_license.id
    returning * into v_license;
  else
    insert into public.sales_partner_program_licenses (
      owner_tenant_id, license_level_key, status, source, max_active_sellers, expires_at
    ) values (
      p_owner_tenant_id, v_key, 'active', 'paid_subscription', v_level.max_active_sellers, null
    )
    returning * into v_license;
  end if;

  insert into public.sales_partner_programs (
    owner_tenant_id, program_key, kind, license_id, active
  ) values (
    p_owner_tenant_id, 'tenant_sales_partner_program', 'tenant_commercial', v_license.id, true
  )
  on conflict (owner_tenant_id, program_key) do update set
    kind = 'tenant_commercial',
    license_id = excluded.license_id,
    active = true
  returning * into v_program;

  if p_owner_user_id is not null then
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      v_program.id, p_owner_user_id, 'program_owner', 'active'
    )
    on conflict (program_id, seller_user_id) do update set
      role = 'program_owner',
      status = 'active',
      updated_at = now();
  end if;

  insert into public.sales_partner_paid_license_activations (
    payment_ref, owner_tenant_id, license_level_key, stripe_price_id, license_id, program_id
  ) values (
    v_pay, p_owner_tenant_id, v_key, v_stripe, v_license.id, v_program.id
  );

  perform public.ensure_sales_partner_commercial_module_projection(p_owner_tenant_id);

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'license_id', v_license.id,
    'program_id', v_program.id,
    'license_level_key', v_key,
    'max_active_sellers', v_level.max_active_sellers,
    'program_key', 'tenant_sales_partner_program',
    'kind', 'tenant_commercial',
    'module_projected', true,
    'seller_panel_route', '/app/sales-partner'
  );
end;
$$;

revoke all on function public.activate_sales_partner_commercial_license_from_payment(uuid, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.activate_sales_partner_commercial_license_from_payment(uuid, text, text, text, uuid)
  to service_role;

select 'PREPARED_ONLY_sales_partner_activate_module_projection_v1' as candidate_status;
