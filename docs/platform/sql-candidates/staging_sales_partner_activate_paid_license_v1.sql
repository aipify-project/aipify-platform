-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 — Auto-activate tenant_commercial Sales Partner license after verified payment
--
-- Called ONLY from server webhook path after captured Sandbox/LIVE payment proof.
-- Never invoke for manual license activation. Never grant without matching Core price bind.
--
-- Effects on success:
--   1) sales_partner_program_licenses (source=paid_subscription, status=active)
--   2) sales_partner_programs (program_key=tenant_sales_partner_program, kind=tenant_commercial)
--   3) sales_partner_program_memberships (program_owner for p_owner_user_id when provided)
--
-- Capacity / upgrade:
--   Re-calling with a higher license_level_key updates max_active_sellers from Core catalog
--   (subscription upgrade path). Capacity notifications remain event
--   sales_partner_seller_capacity_reached (deliveryImplemented still false in TS contract).
--
-- Custom: refuses when price_amount_major or max_active_sellers is null.

create table if not exists public.sales_partner_paid_license_activations (
  id uuid primary key default gen_random_uuid(),
  payment_ref text not null unique,
  owner_tenant_id uuid not null,
  license_level_key text not null
    references public.sales_partner_license_levels (license_level_key),
  stripe_price_id text,
  license_id uuid,
  program_id uuid,
  created_at timestamptz not null default now()
);

revoke all on table public.sales_partner_paid_license_activations from public, anon, authenticated;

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
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'license_id', v_existing.license_id,
      'program_id', v_existing.program_id,
      'license_level_key', v_existing.license_level_key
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

  -- Bind check: Stripe price must match Core commerce variant when provided.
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

  -- Prefer existing tenant_commercial license row for this owner; else insert.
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

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'license_id', v_license.id,
    'program_id', v_program.id,
    'license_level_key', v_key,
    'max_active_sellers', v_level.max_active_sellers,
    'program_key', 'tenant_sales_partner_program',
    'kind', 'tenant_commercial',
    'seller_panel_route', '/app/sales-partner',
    'note', 'Panel layout still CSP-identity gated until companion host YES wires tenant_commercial snapshot'
  );
end;
$$;

revoke all on function public.activate_sales_partner_commercial_license_from_payment(uuid, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.activate_sales_partner_commercial_license_from_payment(uuid, text, text, text, uuid)
  to service_role;
