-- CANDIDATE ONLY — DO NOT APPLY without exact owner YES_G (Staging first).
-- AIPIFY_PAYMENT_LICENSE_OWNER_QA_CLOSURE_V2 — permanent Core: duration ≠ product package
-- Target Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw (separate YES)
-- Apply-side mutations on existing customer rows: 0 (schema + function rewrite only).
-- YES_A rejected (lifetime ≠ unlimited). YES_F HOLD (no datarepair). SP / domain RPCs untouched.

-- ---------------------------------------------------------------------------
-- 1) Persisted product package identity (independent of billing_cycle / lifetime)
-- ---------------------------------------------------------------------------
alter table public.subscriptions
  add column if not exists product_package_key text;

alter table public.subscriptions
  drop constraint if exists subscriptions_product_package_key_check;

alter table public.subscriptions
  add constraint subscriptions_product_package_key_check
  check (
    product_package_key is null
    or product_package_key in ('starter', 'growth', 'business', 'enterprise')
  );

comment on column public.subscriptions.product_package_key is
  'Authoritative APP capacity package (starter|growth|business|enterprise). Independent of billing_cycle/lifetime duration. Null = legacy/ambiguous — fail closed on new capacity writes.';

-- ---------------------------------------------------------------------------
-- 2) Capacity resolver — never treat lifetime as a package; fail closed
-- ---------------------------------------------------------------------------
create or replace function public._resolve_product_package_capacity(p_package_key text)
returns table (
  package_key text,
  max_users integer,
  max_installations integer,
  max_domains integer,
  is_custom boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text := lower(nullif(btrim(coalesce(p_package_key, '')), ''));
  v_plan public.plans%rowtype;
begin
  if v_key is null or v_key = 'lifetime' then
    raise exception 'PRODUCT_PACKAGE_REQUIRED' using errcode = 'P0001';
  end if;
  if v_key not in ('starter', 'growth', 'business', 'enterprise') then
    raise exception 'PRODUCT_PACKAGE_INVALID' using errcode = 'P0001';
  end if;

  select *
  into v_plan
  from public.plans p
  where p.plan_key = v_key
    and p.is_active = true
  order by
    case lower(p.billing_cycle)
      when 'monthly' then 1
      when 'yearly' then 2
      else 3
    end
  limit 1;

  if v_plan.id is null then
    raise exception 'PRODUCT_PACKAGE_PLAN_MISSING' using errcode = 'P0001';
  end if;

  -- Kompis / catalog ceilings: users + installations from package.
  -- Domains are a separate commercial dimension; catalog max_domains is seed-only on insert.
  if v_plan.max_users is null or v_plan.max_installations is null then
    if v_key = 'enterprise' then
      raise exception 'PRODUCT_PACKAGE_CUSTOM_MAX_REQUIRED' using errcode = 'P0001';
    end if;
    raise exception 'PRODUCT_PACKAGE_CAPACITY_INCOMPLETE' using errcode = 'P0001';
  end if;

  return query
  select
    v_key,
    v_plan.max_users,
    v_plan.max_installations,
    v_plan.max_domains,
    false;
end;
$$;

revoke all on function public._resolve_product_package_capacity(text) from public, anon, authenticated;
grant execute on function public._resolve_product_package_capacity(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3) Replace commercial plan assign — stop coalesce(null, prior max)
-- ---------------------------------------------------------------------------
drop function if exists public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text
);

create or replace function public.set_platform_portal_customer_commercial_plan(
  p_customer_id uuid,
  p_plan_id uuid,
  p_mode text,
  p_start_mode text,
  p_trial_days integer,
  p_internal_reason text,
  p_idempotency_key text,
  p_product_package_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text;
  v_start_mode text;
  v_reason text;
  v_key text;
  v_payload_hash text;
  v_plan public.plans%rowtype;
  v_company_id uuid;
  v_existing public.subscriptions%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_created boolean := false;
  v_replaced_id uuid := null;
  v_status text;
  v_now timestamptz := now();
  v_period_end timestamptz;
  v_audit jsonb;
  v_result jsonb;
  v_prior jsonb;
  v_package_key text;
  v_max_users integer;
  v_max_installations integer;
  v_max_domains integer;
  v_pkg record;
begin
  perform public._ppsf258_require_platform_access();

  if p_customer_id is null then
    raise exception 'INVALID_CUSTOMER' using errcode = 'P0001';
  end if;
  if p_plan_id is null then
    raise exception 'INVALID_PLAN' using errcode = 'P0001';
  end if;

  v_mode := lower(nullif(btrim(coalesce(p_mode, '')), ''));
  if v_mode is null or v_mode not in ('lifetime', 'recurring') then
    raise exception 'INVALID_MODE' using errcode = 'P0001';
  end if;

  v_start_mode := lower(nullif(btrim(coalesce(p_start_mode, '')), ''));
  if v_start_mode is null or v_start_mode not in ('now', 'trial') then
    raise exception 'INVALID_START_MODE' using errcode = 'P0001';
  end if;

  v_reason := nullif(btrim(coalesce(p_internal_reason, '')), '');
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'INVALID_INTERNAL_REASON' using errcode = 'P0001';
  end if;

  v_key := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  if v_key is null or char_length(v_key) < 8 or char_length(v_key) > 128 then
    raise exception 'INVALID_IDEMPOTENCY_KEY' using errcode = 'P0001';
  end if;

  if v_start_mode = 'trial' or p_trial_days is not null then
    raise exception 'TRIAL_NOT_SUPPORTED' using errcode = 'P0001';
  end if;

  v_package_key := lower(nullif(btrim(coalesce(p_product_package_key, '')), ''));

  v_payload_hash := md5(
    p_customer_id::text || '|' ||
    p_plan_id::text || '|' ||
    v_mode || '|' ||
    v_start_mode || '|' ||
    coalesce(p_trial_days::text, '') || '|' ||
    coalesce(v_package_key, '') || '|' ||
    v_reason
  );

  select metadata
  into v_prior
  from public.platform_admin_audit_logs
  where action_type = 'platform_customer_commercial_plan_set'
    and metadata->>'idempotency_key' = v_key
  order by created_at desc
  limit 1;

  if v_prior is not null then
    if coalesce(v_prior->>'payload_hash', '') <> v_payload_hash then
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
    end if;

    select *
    into v_subscription
    from public.subscriptions s
    where s.id = nullif(v_prior->>'subscription_id', '')::uuid;

    if v_subscription.id is null then
      raise exception 'IDEMPOTENCY_REPLAY_MISSING' using errcode = 'P0001';
    end if;

    return jsonb_build_object(
      'customer_id', p_customer_id,
      'subscription', jsonb_build_object(
        'id', v_subscription.id,
        'plan_id', v_subscription.plan_id,
        'plan_key', v_subscription.plan_key,
        'plan_name', v_subscription.plan_name,
        'product_package_key', v_subscription.product_package_key,
        'mode', case
          when lower(coalesce(v_subscription.billing_cycle, '')) = 'lifetime'
            or lower(coalesce(v_subscription.plan_type, '')) = 'lifetime'
            or lower(coalesce(v_subscription.plan_key, '')) = 'lifetime'
          then 'lifetime'
          else 'recurring'
        end,
        'status', v_subscription.status,
        'trial_starts_at', v_subscription.trial_starts_at,
        'trial_ends_at', v_subscription.trial_ends_at,
        'current_period_starts_at', v_subscription.current_period_start,
        'current_period_ends_at', v_subscription.current_period_end,
        'created_at', v_subscription.created_at,
        'updated_at', v_subscription.updated_at
      ),
      'created', false,
      'replaced_subscription_id', null,
      'idempotent_replay', true
    );
  end if;

  select cu.company_id
  into v_company_id
  from public.customers cu
  join public.companies co on co.id = cu.company_id
  join public.organizations o on o.id = cu.id
  where cu.id = p_customer_id
    and coalesce(co.is_platform, false) = false
    and co.id <> '2697c432-d03d-44f6-839c-66200fd20b55'::uuid
    and cu.id <> '97a4bbcd-a223-47bd-9a3e-eadab02aaf1c'::uuid
    and co.id <> '9a2a6eab-e47d-4473-9fd5-baee226d4db7'::uuid
    and lower(coalesce(o.slug, '')) <> 'my-company-1'
    and lower(coalesce(co.slug, '')) <> 'my-company-1';

  if v_company_id is null then
    raise exception 'CUSTOMER_NOT_FOUND' using errcode = 'P0001';
  end if;

  select *
  into v_plan
  from public.plans p
  where p.id = p_plan_id
    and p.is_active = true
    and p.plan_key in ('starter', 'growth', 'business', 'enterprise', 'lifetime')
    and p.billing_cycle in ('monthly', 'yearly', 'lifetime');

  if v_plan.id is null then
    raise exception 'PLAN_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_mode = 'lifetime' then
    if lower(v_plan.plan_key) <> 'lifetime' or lower(v_plan.billing_cycle) <> 'lifetime' then
      raise exception 'PLAN_LIFETIME_UNSUPPORTED' using errcode = 'P0001';
    end if;
  else
    if lower(v_plan.plan_key) = 'lifetime' or lower(v_plan.billing_cycle) = 'lifetime' then
      raise exception 'PLAN_RECURRING_UNSUPPORTED' using errcode = 'P0001';
    end if;
    if lower(v_plan.billing_cycle) not in ('monthly', 'yearly') then
      raise exception 'PLAN_RECURRING_UNSUPPORTED' using errcode = 'P0001';
    end if;
  end if;

  -- Resolve package: lifetime duration never implies package; recurring may inherit plan_key.
  if v_package_key is null then
    if v_mode = 'lifetime' then
      raise exception 'PRODUCT_PACKAGE_REQUIRED' using errcode = 'P0001';
    end if;
    if lower(v_plan.plan_key) in ('starter', 'growth', 'business', 'enterprise') then
      v_package_key := lower(v_plan.plan_key);
    else
      raise exception 'PRODUCT_PACKAGE_REQUIRED' using errcode = 'P0001';
    end if;
  end if;

  select *
  into v_pkg
  from public._resolve_product_package_capacity(v_package_key);

  v_max_users := v_pkg.max_users;
  v_max_installations := v_pkg.max_installations;
  v_max_domains := v_pkg.max_domains;

  select *
  into v_existing
  from public.subscriptions s
  where s.customer_id = p_customer_id
  for update;

  if v_existing.id is not null
     and lower(coalesce(v_existing.status, '')) in ('active', 'trialing', 'past_due') then
    if lower(coalesce(v_existing.plan_id::text, '')) = p_plan_id::text
       and coalesce(lower(v_existing.product_package_key), '') = v_package_key
       and (
         (v_mode = 'lifetime' and (
           lower(coalesce(v_existing.billing_cycle, '')) = 'lifetime'
           or lower(coalesce(v_existing.plan_key, '')) = 'lifetime'
         ))
         or
         (v_mode = 'recurring' and lower(coalesce(v_existing.billing_cycle, '')) in ('monthly', 'yearly'))
       )
       and lower(coalesce(v_existing.status, '')) = 'active' then
      raise exception 'ACTIVE_PLAN_CONFLICT' using errcode = 'P0001';
    end if;
    raise exception 'ACTIVE_PLAN_CONFLICT' using errcode = 'P0001';
  end if;

  v_status := 'active';
  if v_mode = 'lifetime' then
    v_period_end := null;
  elsif lower(v_plan.billing_cycle) = 'yearly' then
    v_period_end := v_now + interval '1 year';
  else
    v_period_end := v_now + interval '1 month';
  end if;

  if v_existing.id is null then
    insert into public.subscriptions (
      customer_id,
      plan_name,
      plan_type,
      status,
      trial_starts_at,
      trial_ends_at,
      billing_cycle,
      price_amount,
      currency,
      max_users,
      max_installations,
      max_domains,
      plan_id,
      plan_key,
      product_package_key,
      current_period_start,
      current_period_end,
      provider,
      provider_subscription_id,
      license_service_status,
      cancelled_at
    ) values (
      p_customer_id,
      v_plan.name,
      v_plan.plan_key,
      v_status,
      null,
      null,
      v_plan.billing_cycle,
      coalesce(v_plan.price_amount, 0),
      coalesce(nullif(btrim(v_plan.currency), ''), 'NOK'),
      v_max_users,
      v_max_installations,
      v_max_domains,
      v_plan.id,
      v_plan.plan_key,
      v_package_key,
      v_now,
      v_period_end,
      'manual',
      null,
      'active',
      null
    )
    returning * into v_subscription;
    v_created := true;
  else
    -- One row per customer; cancelled/paused may be replaced in place.
    -- Domains preserved on update (separate capacity dimension / purchased extras).
    v_replaced_id := v_existing.id;
    update public.subscriptions s
    set
      plan_name = v_plan.name,
      plan_type = v_plan.plan_key,
      status = v_status,
      trial_starts_at = null,
      trial_ends_at = null,
      billing_cycle = v_plan.billing_cycle,
      price_amount = coalesce(v_plan.price_amount, 0),
      currency = coalesce(nullif(btrim(v_plan.currency), ''), 'NOK'),
      max_users = v_max_users,
      max_installations = v_max_installations,
      max_domains = s.max_domains,
      plan_id = v_plan.id,
      plan_key = v_plan.plan_key,
      product_package_key = v_package_key,
      current_period_start = v_now,
      current_period_end = v_period_end,
      provider = coalesce(nullif(btrim(s.provider), ''), 'manual'),
      license_service_status = 'active',
      cancelled_at = null,
      service_paused_at = null,
      payment_overdue_since = null,
      grace_period_ends_at = null,
      updated_at = v_now
    where s.id = v_existing.id
    returning * into v_subscription;
    v_created := false;
  end if;

  v_result := jsonb_build_object(
    'customer_id', p_customer_id,
    'subscription', jsonb_build_object(
      'id', v_subscription.id,
      'plan_id', v_subscription.plan_id,
      'plan_key', v_subscription.plan_key,
      'plan_name', v_subscription.plan_name,
      'product_package_key', v_subscription.product_package_key,
      'mode', v_mode,
      'status', v_subscription.status,
      'max_users', v_subscription.max_users,
      'max_installations', v_subscription.max_installations,
      'max_domains', v_subscription.max_domains,
      'trial_starts_at', v_subscription.trial_starts_at,
      'trial_ends_at', v_subscription.trial_ends_at,
      'current_period_starts_at', v_subscription.current_period_start,
      'current_period_ends_at', v_subscription.current_period_end,
      'created_at', v_subscription.created_at,
      'updated_at', v_subscription.updated_at
    ),
    'created', v_created,
    'replaced_subscription_id', v_replaced_id,
    'idempotent_replay', false
  );

  begin
    v_audit := jsonb_build_object(
      'idempotency_key', v_key,
      'payload_hash', v_payload_hash,
      'subscription_id', v_subscription.id,
      'plan_id', v_plan.id,
      'plan_key', v_plan.plan_key,
      'product_package_key', v_package_key,
      'mode', v_mode,
      'start_mode', v_start_mode,
      'internal_reason', v_reason,
      'created', v_created,
      'replaced_subscription_id', v_replaced_id,
      'result', v_result
    );
    perform public.record_platform_admin_audit_event(
      'platform_customer_commercial_plan_set',
      'subscription',
      v_subscription.id::text,
      v_audit
    );
  exception
    when others then
      null;
  end;

  return v_result;
end;
$$;

revoke all on function public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text, text
) from public, anon;
grant execute on function public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text, text
) to authenticated;

comment on function public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text, text
) is
  'Platform commercial assign. Duration (mode/plan lifetime|recurring) is independent of product_package_key capacity. Never coalesce null package ceilings with prior max_*. Domains preserved on in-place replace.';

-- ---------------------------------------------------------------------------
-- 4) Rollback / recovery (nondestructive — run only with owner YES)
-- ---------------------------------------------------------------------------
-- See: docs/platform/sql-candidates/yes_g_subscription_product_package_duration_separation_rollback_v1.sql
