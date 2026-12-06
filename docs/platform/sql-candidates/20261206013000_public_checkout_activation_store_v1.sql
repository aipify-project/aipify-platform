-- AIPIFY_GLOBAL_CHECKOUT_OPERATIONAL_COMPLETION_V2
-- Public guest checkout purchase + single-use activation token Core store
-- PREPARED ONLY — do not apply without exact owner YES.
-- Staging first: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw (separate YES)
-- Side effects on apply: schema/RPC only — 0 customer rows, 0 Stripe calls, 0 emails.

begin;

create table if not exists public.public_checkout_purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_ref text not null,
  product_family text not null,
  product_key text not null,
  plan_key text not null,
  billing_interval text not null check (billing_interval in ('month', 'year')),
  offer_id text,
  currency text,
  amount_major numeric,
  locale text,
  sales_link_code text,
  stripe_checkout_session_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_invoice_id text,
  payment_verified boolean not null default false,
  payment_verified_at timestamptz,
  stripe_event_id text,
  buyer_email_normalized text,
  company_name text,
  tax_id text,
  billing_address jsonb not null default '{}'::jsonb,
  organization_id uuid,
  customer_id uuid,
  entitlement_id uuid,
  status text not null default 'pending_payment'
    check (status in (
      'pending_payment',
      'payment_received',
      'activation_pending',
      'activation_incomplete_profile',
      'activation_complete',
      'checkout_cancelled',
      'payment_failed',
      'recovery_required'
    )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_checkout_purchases_ref_unique unique (purchase_ref)
);

create unique index if not exists public_checkout_purchases_stripe_session_uidx
  on public.public_checkout_purchases (stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;

create unique index if not exists public_checkout_purchases_stripe_event_uidx
  on public.public_checkout_purchases (stripe_event_id)
  where stripe_event_id is not null;

create table if not exists public.public_checkout_activation_tokens (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.public_checkout_purchases(id),
  token_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint public_checkout_activation_tokens_hash_unique unique (token_hash)
);

create index if not exists public_checkout_activation_tokens_purchase_idx
  on public.public_checkout_activation_tokens (purchase_id, created_at desc);

alter table public.public_checkout_purchases enable row level security;
alter table public.public_checkout_activation_tokens enable row level security;
revoke all on public.public_checkout_purchases from public, anon, authenticated;
revoke all on public.public_checkout_activation_tokens from public, anon, authenticated;
grant select, insert, update on public.public_checkout_purchases to service_role;
grant select, insert, update on public.public_checkout_activation_tokens to service_role;

-- Idempotent webhook upsert for guest public checkout (no org invent).
create or replace function public.record_public_checkout_payment_verified(
  p_purchase_ref text,
  p_stripe_event_id text,
  p_stripe_checkout_session_id text,
  p_stripe_customer_id text,
  p_stripe_subscription_id text,
  p_stripe_invoice_id text,
  p_buyer_email text,
  p_company_name text,
  p_tax_id text,
  p_billing_address jsonb,
  p_product_family text,
  p_product_key text,
  p_plan_key text,
  p_billing_interval text,
  p_offer_id text,
  p_currency text,
  p_amount_major numeric,
  p_locale text,
  p_sales_link_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.public_checkout_purchases;
begin
  if p_purchase_ref is null or length(trim(p_purchase_ref)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'purchase_ref_required');
  end if;
  if p_stripe_event_id is null or length(trim(p_stripe_event_id)) < 3 then
    return jsonb_build_object('ok', false, 'error', 'stripe_event_required');
  end if;

  select * into v_row
  from public.public_checkout_purchases
  where stripe_event_id = trim(p_stripe_event_id)
  limit 1;
  if found then
    return jsonb_build_object('ok', true, 'replayed', true, 'purchase_id', v_row.id, 'status', v_row.status);
  end if;

  insert into public.public_checkout_purchases as p (
    purchase_ref, product_family, product_key, plan_key, billing_interval, offer_id,
    currency, amount_major, locale, sales_link_code,
    stripe_checkout_session_id, stripe_customer_id, stripe_subscription_id, stripe_invoice_id,
    payment_verified, payment_verified_at, stripe_event_id,
    buyer_email_normalized, company_name, tax_id, billing_address, status, updated_at
  ) values (
    trim(p_purchase_ref),
    coalesce(nullif(trim(p_product_family), ''), 'unknown'),
    coalesce(nullif(trim(p_product_key), ''), 'unknown'),
    coalesce(nullif(trim(p_plan_key), ''), 'unknown'),
    case when p_billing_interval in ('month', 'year') then p_billing_interval else 'month' end,
    nullif(trim(p_offer_id), ''),
    nullif(trim(p_currency), ''),
    p_amount_major,
    nullif(trim(p_locale), ''),
    nullif(trim(p_sales_link_code), ''),
    nullif(trim(p_stripe_checkout_session_id), ''),
    nullif(trim(p_stripe_customer_id), ''),
    nullif(trim(p_stripe_subscription_id), ''),
    nullif(trim(p_stripe_invoice_id), ''),
    true,
    now(),
    trim(p_stripe_event_id),
    lower(nullif(trim(p_buyer_email), '')),
    nullif(trim(p_company_name), ''),
    nullif(trim(p_tax_id), ''),
    coalesce(p_billing_address, '{}'::jsonb),
    'payment_received',
    now()
  )
  on conflict (purchase_ref) do update set
    stripe_event_id = coalesce(p.stripe_event_id, excluded.stripe_event_id),
    stripe_checkout_session_id = coalesce(p.stripe_checkout_session_id, excluded.stripe_checkout_session_id),
    stripe_customer_id = coalesce(p.stripe_customer_id, excluded.stripe_customer_id),
    stripe_subscription_id = coalesce(p.stripe_subscription_id, excluded.stripe_subscription_id),
    stripe_invoice_id = coalesce(p.stripe_invoice_id, excluded.stripe_invoice_id),
    payment_verified = true,
    payment_verified_at = coalesce(p.payment_verified_at, now()),
    buyer_email_normalized = coalesce(p.buyer_email_normalized, excluded.buyer_email_normalized),
    company_name = coalesce(p.company_name, excluded.company_name),
    tax_id = coalesce(p.tax_id, excluded.tax_id),
    billing_address = case
      when p.billing_address = '{}'::jsonb then excluded.billing_address
      else p.billing_address
    end,
    status = case
      when p.status in ('activation_complete', 'activation_incomplete_profile', 'activation_pending') then p.status
      else 'payment_received'
    end,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object('ok', true, 'replayed', false, 'purchase_id', v_row.id, 'status', v_row.status);
end;
$$;

revoke all on function public.record_public_checkout_payment_verified(
  text, text, text, text, text, text, text, text, text, jsonb, text, text, text, text, text, text, numeric, text, text
) from public, anon, authenticated;
grant execute on function public.record_public_checkout_payment_verified(
  text, text, text, text, text, text, text, text, text, jsonb, text, text, text, text, text, text, numeric, text, text
) to service_role;

-- Issue single-use activation token (hash only stored).
create or replace function public.issue_public_checkout_activation_token(
  p_purchase_ref text,
  p_token_hash text,
  p_ttl_minutes integer default 60
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase public.public_checkout_purchases;
  v_expires timestamptz;
begin
  if p_token_hash is null or length(trim(p_token_hash)) < 32 then
    return jsonb_build_object('ok', false, 'error', 'token_hash_required');
  end if;

  select * into v_purchase
  from public.public_checkout_purchases
  where purchase_ref = trim(p_purchase_ref)
  limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'purchase_not_found');
  end if;
  if v_purchase.payment_verified is not true then
    return jsonb_build_object('ok', false, 'error', 'payment_not_verified');
  end if;

  v_expires := now() + make_interval(mins => greatest(coalesce(p_ttl_minutes, 60), 5));

  insert into public.public_checkout_activation_tokens (purchase_id, token_hash, expires_at)
  values (v_purchase.id, trim(p_token_hash), v_expires);

  update public.public_checkout_purchases
  set status = 'activation_pending', updated_at = now()
  where id = v_purchase.id
    and status in ('payment_received', 'activation_pending', 'recovery_required');

  return jsonb_build_object('ok', true, 'expires_at', v_expires, 'purchase_id', v_purchase.id);
end;
$$;

revoke all on function public.issue_public_checkout_activation_token(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.issue_public_checkout_activation_token(text, text, integer)
  to service_role;

-- Consume token once; does not create org/customer (activation binder is separate YES).
create or replace function public.consume_public_checkout_activation_token(
  p_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.public_checkout_activation_tokens;
  v_purchase public.public_checkout_purchases;
begin
  select * into v_token
  from public.public_checkout_activation_tokens
  where token_hash = trim(p_token_hash)
  limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'activation_token_invalid');
  end if;
  if v_token.consumed_at is not null then
    return jsonb_build_object('ok', false, 'error', 'activation_token_invalid');
  end if;
  if v_token.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'activation_token_expired');
  end if;

  select * into v_purchase from public.public_checkout_purchases where id = v_token.purchase_id;
  if not found or v_purchase.payment_verified is not true then
    return jsonb_build_object('ok', false, 'error', 'payment_not_verified');
  end if;

  update public.public_checkout_activation_tokens
  set consumed_at = now()
  where id = v_token.id and consumed_at is null;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'activation_token_invalid');
  end if;

  return jsonb_build_object(
    'ok', true,
    'purchase_ref', v_purchase.purchase_ref,
    'product_family', v_purchase.product_family,
    'product_key', v_purchase.product_key,
    'plan_key', v_purchase.plan_key,
    'billing_interval', v_purchase.billing_interval,
    'offer_id', v_purchase.offer_id,
    'buyer_email_normalized', v_purchase.buyer_email_normalized,
    'company_name', v_purchase.company_name,
    'organization_id', v_purchase.organization_id,
    'customer_id', v_purchase.customer_id,
    'status', v_purchase.status
  );
end;
$$;

revoke all on function public.consume_public_checkout_activation_token(text)
  from public, anon, authenticated;
grant execute on function public.consume_public_checkout_activation_token(text)
  to service_role;

commit;
