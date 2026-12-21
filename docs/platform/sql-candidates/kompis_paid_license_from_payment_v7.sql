-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact file.
-- Accidental execution stops before any schema change.

do $$
begin
  raise exception 'APPLY_BLOCKED kompis_paid_license_from_payment_v7';
end $$;

-- Scope
-- Service-role fulfillment after a verified Stripe checkout for Kompis Web
-- and Kompis Bedrift. Creates or updates the existing tenant_modules rows.
-- Does not open checkout, change prices, publish offers, send mail, or grant
-- extra-domain / extra-employee add-ons. Sales Partner remains on
-- activate_sales_partner_commercial_license_from_payment.

create table if not exists public.kompis_paid_license_activations (
  payment_ref text primary key,
  customer_id uuid not null references public.customers (id) on delete cascade,
  product_key text not null
    check (product_key in ('kompis_web', 'kompis_bedrift')),
  plan_or_variant text not null,
  billing_interval text not null
    check (billing_interval in ('month', 'year')),
  stripe_price_id text,
  paid_through_at timestamptz not null,
  created_at timestamptz not null default now()
);

revoke all on table public.kompis_paid_license_activations from public, anon, authenticated;
alter table public.kompis_paid_license_activations enable row level security;

create or replace function public.activate_kompis_web_license_from_payment(
  p_customer_id uuid,
  p_plan_or_variant text,
  p_billing_interval text,
  p_payment_ref text,
  p_stripe_price_id text default null,
  p_paid_through_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text := lower(btrim(coalesce(p_plan_or_variant, '')));
  v_interval text := lower(btrim(coalesce(p_billing_interval, '')));
  v_pay text := btrim(coalesce(p_payment_ref, ''));
  v_stripe text := nullif(btrim(coalesce(p_stripe_price_id, '')), '');
  v_now timestamptz := now();
  v_paid timestamptz := p_paid_through_at;
  v_row public.tenant_modules;
  v_prior public.kompis_paid_license_activations;
  v_next_version integer;
  v_hash text;
begin
  if coalesce(auth.jwt()->>'role', '') is distinct from 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED' using errcode = '42501';
  end if;
  if p_customer_id is null then
    raise exception 'INVALID_CUSTOMER' using errcode = 'P0001';
  end if;
  if v_plan not in ('standard', 'pro') then
    raise exception 'PAYMENT_PLAN_NOT_PAID' using errcode = 'P0001';
  end if;
  if v_interval not in ('month', 'year') then
    raise exception 'INVALID_BILLING_INTERVAL' using errcode = 'P0001';
  end if;
  if v_pay is null or char_length(v_pay) < 8 or char_length(v_pay) > 128 then
    raise exception 'INVALID_PAYMENT_REF' using errcode = 'P0001';
  end if;
  if v_paid is null or v_paid <= v_now then
    raise exception 'PAID_THROUGH_NOT_FUTURE' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.customers c where c.id = p_customer_id) then
    raise exception 'CUSTOMER_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_prior
  from public.kompis_paid_license_activations
  where payment_ref = v_pay;
  if v_prior.payment_ref is not null then
    if v_prior.customer_id is distinct from p_customer_id
       or v_prior.product_key is distinct from 'kompis_web'
       or v_prior.plan_or_variant is distinct from v_plan
       or v_prior.billing_interval is distinct from v_interval then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    return jsonb_build_object(
      'ok', true,
      'replay', true,
      'product_key', 'kompis_web',
      'plan', v_plan,
      'paid_through_at', v_prior.paid_through_at
    );
  end if;

  perform 1 from public.customers where id = p_customer_id for update;

  select * into v_row
  from public.tenant_modules
  where tenant_id = p_customer_id
    and module_key = 'website_kompis'
  for update;

  if v_row.id is not null
     and v_row.website_kompis_plan = 'pro'
     and v_plan = 'standard' then
    raise exception 'PAYMENT_DOWNGRADE_NOT_ALLOWED' using errcode = 'P0001';
  end if;

  if v_row.website_kompis_paid_through_at is not null
     and v_row.website_kompis_paid_through_at > v_paid then
    v_paid := v_row.website_kompis_paid_through_at;
  end if;

  v_next_version := coalesce(v_row.website_kompis_plan_version, 0) + 1;
  v_hash := md5(
    p_customer_id::text || '|kompis_web|' || v_plan || '|' || v_interval || '|' || v_pay
  );

  if v_row.id is null then
    insert into public.tenant_modules (
      tenant_id, module_key, licensed, enabled, status, activated_at,
      website_kompis_plan, website_kompis_plan_state, website_kompis_plan_version,
      website_kompis_paid_through_at, website_kompis_billing_interval, metadata
    ) values (
      p_customer_id, 'website_kompis', true, true, 'enabled', v_now,
      v_plan, 'active', v_next_version,
      v_paid, v_interval,
      jsonb_build_object('source', 'verified_payment', 'product', 'kompis_web')
    )
    returning * into v_row;
  else
    update public.tenant_modules
    set
      licensed = true,
      enabled = true,
      status = 'enabled',
      activated_at = coalesce(activated_at, v_now),
      website_kompis_plan = v_plan,
      website_kompis_plan_state = 'active',
      website_kompis_plan_version = v_next_version,
      website_kompis_paid_through_at = v_paid,
      website_kompis_billing_interval = v_interval,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'source', 'verified_payment',
        'product', 'kompis_web'
      ),
      updated_at = v_now
    where id = v_row.id
    returning * into v_row;
  end if;

  insert into public.website_kompis_plan_events (
    customer_id, plan, plan_state, source, event_id, idempotency_key,
    payload_hash, plan_version, lifecycle_action, paid_through_at, billing_interval
  ) values (
    p_customer_id, v_plan, 'active', 'payment', v_pay, v_pay,
    v_hash, v_next_version, 'plan_write', v_paid, v_interval
  );

  insert into public.kompis_paid_license_activations (
    payment_ref, customer_id, product_key, plan_or_variant,
    billing_interval, stripe_price_id, paid_through_at
  ) values (
    v_pay, p_customer_id, 'kompis_web', v_plan,
    v_interval, v_stripe, v_paid
  );

  return jsonb_build_object(
    'ok', true,
    'replay', false,
    'product_key', 'kompis_web',
    'plan', v_plan,
    'state', 'active',
    'version', v_next_version,
    'paid_through_at', v_paid,
    'billing_interval', v_interval
  );
end;
$$;

create or replace function public.activate_kompis_bedrift_license_from_payment(
  p_customer_id uuid,
  p_plan_or_variant text,
  p_billing_interval text,
  p_payment_ref text,
  p_stripe_price_id text default null,
  p_paid_through_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_variant text := lower(btrim(coalesce(p_plan_or_variant, '')));
  v_interval text := lower(btrim(coalesce(p_billing_interval, '')));
  v_pay text := btrim(coalesce(p_payment_ref, ''));
  v_stripe text := nullif(btrim(coalesce(p_stripe_price_id, '')), '');
  v_now timestamptz := now();
  v_paid timestamptz := p_paid_through_at;
  v_row public.tenant_modules;
  v_prior public.kompis_paid_license_activations;
  v_current text;
  v_rank_new integer;
  v_rank_old integer;
begin
  if coalesce(auth.jwt()->>'role', '') is distinct from 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED' using errcode = '42501';
  end if;
  if p_customer_id is null then
    raise exception 'INVALID_CUSTOMER' using errcode = 'P0001';
  end if;
  if v_variant not in ('starter', 'professional', 'business', 'enterprise') then
    raise exception 'PAYMENT_VARIANT_NOT_PAID' using errcode = 'P0001';
  end if;
  if v_interval not in ('month', 'year') then
    raise exception 'INVALID_BILLING_INTERVAL' using errcode = 'P0001';
  end if;
  if v_pay is null or char_length(v_pay) < 8 or char_length(v_pay) > 128 then
    raise exception 'INVALID_PAYMENT_REF' using errcode = 'P0001';
  end if;
  if v_paid is null or v_paid <= v_now then
    raise exception 'PAID_THROUGH_NOT_FUTURE' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.customers c where c.id = p_customer_id) then
    raise exception 'CUSTOMER_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_prior
  from public.kompis_paid_license_activations
  where payment_ref = v_pay;
  if v_prior.payment_ref is not null then
    if v_prior.customer_id is distinct from p_customer_id
       or v_prior.product_key is distinct from 'kompis_bedrift'
       or v_prior.plan_or_variant is distinct from v_variant
       or v_prior.billing_interval is distinct from v_interval then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;
    return jsonb_build_object(
      'ok', true,
      'replay', true,
      'product_key', 'kompis_bedrift',
      'variant', v_variant,
      'paid_through_at', v_prior.paid_through_at
    );
  end if;

  perform 1 from public.customers where id = p_customer_id for update;

  select * into v_row
  from public.tenant_modules
  where tenant_id = p_customer_id
    and module_key = 'kompis_bedrift'
  for update;

  v_current := lower(coalesce(v_row.metadata ->> 'variant_key', ''));
  v_rank_new := case v_variant
    when 'starter' then 1
    when 'professional' then 2
    when 'business' then 3
    when 'enterprise' then 4
  end;
  v_rank_old := case v_current
    when 'starter' then 1
    when 'professional' then 2
    when 'business' then 3
    when 'enterprise' then 4
    else 0
  end;
  if v_rank_old > v_rank_new then
    raise exception 'PAYMENT_DOWNGRADE_NOT_ALLOWED' using errcode = 'P0001';
  end if;

  if (v_row.metadata ->> 'paid_through_at') is not null
     and (v_row.metadata ->> 'paid_through_at')::timestamptz > v_paid then
    v_paid := (v_row.metadata ->> 'paid_through_at')::timestamptz;
  end if;

  if v_row.id is null then
    insert into public.tenant_modules (
      tenant_id, module_key, licensed, enabled, status, activated_at, metadata
    ) values (
      p_customer_id, 'kompis_bedrift', true, true, 'enabled', v_now,
      jsonb_build_object(
        'source', 'verified_payment',
        'product', 'kompis_bedrift',
        'variant_key', v_variant,
        'billing_interval', v_interval,
        'paid_through_at', v_paid,
        'payment_ref', v_pay
      )
    )
    returning * into v_row;
  else
    update public.tenant_modules
    set
      licensed = true,
      enabled = true,
      status = 'enabled',
      activated_at = coalesce(activated_at, v_now),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'source', 'verified_payment',
        'product', 'kompis_bedrift',
        'variant_key', v_variant,
        'billing_interval', v_interval,
        'paid_through_at', v_paid,
        'payment_ref', v_pay
      ),
      updated_at = v_now
    where id = v_row.id
    returning * into v_row;
  end if;

  insert into public.kompis_paid_license_activations (
    payment_ref, customer_id, product_key, plan_or_variant,
    billing_interval, stripe_price_id, paid_through_at
  ) values (
    v_pay, p_customer_id, 'kompis_bedrift', v_variant,
    v_interval, v_stripe, v_paid
  );

  return jsonb_build_object(
    'ok', true,
    'replay', false,
    'product_key', 'kompis_bedrift',
    'variant', v_variant,
    'paid_through_at', v_paid,
    'billing_interval', v_interval
  );
end;
$$;

revoke all on function public.activate_kompis_web_license_from_payment(uuid, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.activate_kompis_web_license_from_payment(uuid, text, text, text, text, timestamptz)
  to service_role;

revoke all on function public.activate_kompis_bedrift_license_from_payment(uuid, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.activate_kompis_bedrift_license_from_payment(uuid, text, text, text, text, timestamptz)
  to service_role;
