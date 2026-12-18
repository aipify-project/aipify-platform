-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_V25_DOMAIN_PURCHASE_PAYMENT_GATE_SECURE
-- Environment: Production Core qbcqoixhrvhnuwphefvw (Staging lacks domain-license foundation)
-- Supersedes incomplete candidate: domain_license_purchase_payment_gate_v25.sql
--   prior SHA256=30f6a0c06698110b5269d9651c49ada98339dd34b7d40e6dcfd3f7e464dc2986 — DO NOT APPLY
--
-- PURPOSE
-- 1) Executable CREATE OR REPLACE of perform_domain_license_action with purchase_domain_license refused.
-- 2) Verified-payment fulfillment bound to payment_events evidence (org, product, qty, currency, amount).
-- 3) Platform-admin capacity provision (no Stripe revenue).
-- 4) Canonical idempotency ledger + concurrency-safe unique indexes.
-- 5) Explicit EXECUTE grants; unauthorized roles denied.
--
-- PRESERVE
-- Existing organization_domain_license_pool rows and domain_license_audit_logs.
-- Applying this file alone does not change purchased_licenses.
--
-- AUTH (SECURITY DEFINER)
-- Never use current_user / session_user as caller privilege proof (definer runs as owner).
-- Authorize via auth.role() = 'service_role' OR (authenticated AND is_platform_admin()).
--
-- PREFLIGHT (Production)
--   select count(*) from public.organization_domain_license_pool;
--   select count(*) from public.domain_license_audit_logs;
--   select to_regprocedure('public.perform_domain_license_action(text,jsonb)') is not null;
--   select to_regprocedure('public._dl505_log(uuid,uuid,text,text,text,jsonb)') is not null;
--   select to_regclass('public.payment_events') is not null;

-- ---------------------------------------------------------------------------
-- 0) Fulfillment ledger (idempotency + concurrency)
-- ---------------------------------------------------------------------------
create table if not exists public.domain_license_fulfillment_ledger (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  idempotency_key text not null,
  product_key text not null,
  quantity integer not null check (quantity >= 1 and quantity <= 50),
  currency text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  payment_ref text,
  stripe_event_id text,
  stripe_invoice_id text,
  payment_event_id uuid,
  source text not null check (source in ('verified_payment', 'platform_admin')),
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint domain_license_fulfillment_ledger_idem_uidx
    unique (organization_id, idempotency_key)
);

create unique index if not exists domain_license_fulfillment_ledger_evt_uidx
  on public.domain_license_fulfillment_ledger (stripe_event_id)
  where stripe_event_id is not null;

create unique index if not exists domain_license_fulfillment_ledger_inv_product_uidx
  on public.domain_license_fulfillment_ledger (organization_id, stripe_invoice_id, product_key)
  where stripe_invoice_id is not null;

alter table public.domain_license_fulfillment_ledger enable row level security;
revoke all on public.domain_license_fulfillment_ledger from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1) Executable refusal of legacy customer purchase_domain_license
--    Full function body preserved except purchase branch.
-- ---------------------------------------------------------------------------
create or replace function public.perform_domain_license_action(
  p_action_type text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_domain_id uuid;
  v_summary jsonb;
  v_domain text;
  v_platform text;
begin
  perform public._bde_require_admin();
  v_org_id := public._presence_tenant_for_auth();
  perform public._dl505_ensure_license_pool(v_org_id);
  v_summary := public._dl505_license_summary(v_org_id);

  if p_action_type = 'create_domain' then
    if (v_summary->>'available')::int <= 0 then
      raise exception 'No available Domain License — purchase Additional Domain License in Marketplace';
    end if;

    v_domain := lower(trim(coalesce(p_payload->>'domain', '')));
    if v_domain = '' then raise exception 'Domain name required'; end if;
    v_platform := coalesce(p_payload->>'connected_platform', 'custom_website');

    insert into public.organization_domains (
      organization_id, domain, display_name, domain_status, connected_platform,
      verification_status, license_status, is_primary
    ) values (
      v_org_id, v_domain, coalesce(p_payload->>'display_name', v_domain), 'pending', v_platform,
      'pending',
      case when (v_summary->>'used')::int = 0 then 'included' else 'licensed' end,
      false
    )
    returning id into v_domain_id;

    perform public._dl505_log(v_org_id, v_domain_id, 'domain_created', null, 'Domain added — pending verification', p_payload);
    return jsonb_build_object('ok', true, 'domain_id', v_domain_id, 'message', 'Domain added');

  elsif p_action_type = 'activate_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    update public.organization_domains
    set domain_status = 'active', verification_status = 'verified', verified_at = coalesce(verified_at, now()), updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_activated', null, 'Domain activated', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'remove_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    if exists (select 1 from public.organization_domains where id = v_domain_id and organization_id = v_org_id and is_primary) then
      raise exception 'Primary domain cannot be removed';
    end if;
    update public.organization_domains set domain_status = 'removed', updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_removed', null, 'Domain removed', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'purchase_domain_license' then
    -- HARD REFUSAL — capacity only via verified payment fulfillment or Platform admin provision.
    perform public._dl505_log(
      v_org_id, null, 'domain_license_purchase_refused', null,
      'Customer purchase_domain_license refused — payment or admin provisioning required',
      coalesce(p_payload, '{}'::jsonb)
    );
    return jsonb_build_object(
      'ok', false,
      'error', 'payment_not_confirmed',
      'message', 'Domain capacity expansion requires verified payment fulfillment or Platform admin provisioning'
    );

  elsif p_action_type = 'assign_user' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    insert into public.domain_user_assignments (organization_id, domain_id, user_id, assignment_role)
    values (v_org_id, v_domain_id, (p_payload->>'user_id')::uuid, coalesce(p_payload->>'assignment_role', 'member'))
    on conflict (organization_id, domain_id, user_id) do update set assignment_role = excluded.assignment_role;
    perform public._dl505_log(v_org_id, v_domain_id, 'user_assigned', null, 'User assigned to domain', p_payload);
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('ok', false, 'error', 'Unknown action');
end;
$$;

revoke all on function public.perform_domain_license_action(text, jsonb) from public, anon;
grant execute on function public.perform_domain_license_action(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Verified payment fulfillment
-- ---------------------------------------------------------------------------
create or replace function public.fulfill_domain_license_purchase_from_verified_payment(
  p_organization_id uuid,
  p_quantity integer,
  p_product_key text,
  p_currency text,
  p_amount_minor bigint,
  p_payment_ref text,
  p_stripe_event_id text,
  p_stripe_invoice_id text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_qty integer := coalesce(p_quantity, 0);
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_currency text := lower(trim(coalesce(p_currency, '')));
  v_amount bigint := coalesce(p_amount_minor, -1);
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_pay text := nullif(trim(coalesce(p_payment_ref, '')), '');
  v_evt text := nullif(trim(coalesce(p_stripe_event_id, '')), '');
  v_inv text := nullif(trim(coalesce(p_stripe_invoice_id, '')), '');
  v_pe public.payment_events%rowtype;
  v_meta jsonb;
  v_payload_amount bigint;
  v_payload_currency text;
  v_payload_product text;
  v_payload_qty integer;
  v_existing public.domain_license_fulfillment_ledger%rowtype;
  v_ledger_id uuid;
  v_purchased_before integer;
  v_purchased_after integer;
begin
  -- Authorize by JWT role + admin helper — never current_user.
  if not (
    v_role = 'service_role'
    or (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false))
  ) then
    raise exception 'forbidden';
  end if;

  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if v_qty < 1 or v_qty > 50 then
    raise exception 'quantity_invalid';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;
  if v_product not in ('kompis_web_extra_site', 'additional_domain_license', 'domain_license') then
    raise exception 'product_unsupported';
  end if;
  if v_currency = '' or v_amount < 0 then
    raise exception 'amount_currency_required';
  end if;
  if v_evt is null and v_inv is null and v_pay is null then
    raise exception 'payment_proof_required';
  end if;

  -- Idempotent replay (atomic via unique key).
  select * into v_existing
  from public.domain_license_fulfillment_ledger
  where organization_id = p_organization_id and idempotency_key = v_key;
  if found then
    return coalesce(v_existing.result, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end if;

  -- Bind to authoritative payment_events row for this organization.
  select pe.* into v_pe
  from public.payment_events pe
  where pe.customer_id = p_organization_id
    and pe.provider = 'stripe'
    and pe.status in ('received', 'processed', 'succeeded', 'verified')
    and (
      (v_evt is not null and pe.provider_event_id = v_evt)
      or (v_inv is not null and (
        pe.raw_payload->>'id' = v_inv
        or pe.raw_payload->'object'->>'id' = v_inv
        or pe.raw_payload->>'invoice' = v_inv
      ))
      or (v_pay is not null and (
        pe.provider_event_id = v_pay
        or pe.raw_payload->>'id' = v_pay
        or pe.raw_payload->>'payment_intent' = v_pay
      ))
    )
  order by pe.created_at desc
  limit 1;

  if v_pe.id is null then
    raise exception 'payment_evidence_not_found';
  end if;

  v_meta := coalesce(v_pe.raw_payload->'metadata', '{}'::jsonb);
  if coalesce(v_meta->>'aipify_org_id', v_meta->>'customer_id', v_meta->>'aipify_customer_id', '') <> ''
     and coalesce(v_meta->>'aipify_org_id', v_meta->>'customer_id', v_meta->>'aipify_customer_id')
         <> p_organization_id::text then
    raise exception 'payment_organization_mismatch';
  end if;

  v_payload_amount := coalesce(
    nullif(v_pe.raw_payload->>'amount_total', '')::bigint,
    nullif(v_meta->>'amount_minor', '')::bigint,
    (nullif(v_meta->>'amount', '')::numeric * 100)::bigint
  );
  v_payload_currency := lower(coalesce(
    nullif(v_pe.raw_payload->>'currency', ''),
    nullif(v_meta->>'currency', ''),
    ''
  ));
  v_payload_product := lower(coalesce(
    nullif(v_meta->>'product_key', ''),
    nullif(v_meta->>'csp_product_key', ''),
    nullif(v_meta->>'plan_key', ''),
    ''
  ));
  v_payload_qty := coalesce(nullif(v_meta->>'quantity', '')::integer, 1);

  if v_payload_amount is null or v_payload_amount <> v_amount then
    raise exception 'payment_amount_mismatch';
  end if;
  if v_payload_currency = '' or v_payload_currency <> v_currency then
    raise exception 'payment_currency_mismatch';
  end if;
  if v_payload_product <> '' and v_payload_product <> v_product
     and v_payload_product not in ('kompis_web_extra_site', 'additional_domain_license', 'domain_license') then
    raise exception 'payment_product_mismatch';
  end if;
  if v_payload_qty <> v_qty then
    raise exception 'payment_quantity_mismatch';
  end if;

  select purchased_licenses into v_purchased_before
  from public.organization_domain_license_pool
  where organization_id = p_organization_id
  for update;

  begin
    insert into public.domain_license_fulfillment_ledger (
      organization_id, idempotency_key, product_key, quantity, currency, amount_minor,
      payment_ref, stripe_event_id, stripe_invoice_id, payment_event_id, source, result
    ) values (
      p_organization_id, v_key, v_product, v_qty, v_currency, v_amount,
      v_pay, v_evt, v_inv, v_pe.id, 'verified_payment', '{}'::jsonb
    )
    returning id into v_ledger_id;
  exception when unique_violation then
    select * into v_existing
    from public.domain_license_fulfillment_ledger
    where organization_id = p_organization_id and idempotency_key = v_key
       or (v_evt is not null and stripe_event_id = v_evt)
    limit 1;
    return coalesce(v_existing.result, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end;

  insert into public.organization_domain_license_pool (organization_id, included_licenses, purchased_licenses)
  values (p_organization_id, 1, 0)
  on conflict (organization_id) do nothing;

  update public.organization_domain_license_pool
  set purchased_licenses = purchased_licenses + v_qty, updated_at = now()
  where organization_id = p_organization_id
  returning purchased_licenses into v_purchased_after;

  perform public._dl505_log(
    p_organization_id,
    null,
    'domain_license_purchased_verified',
    null,
    'Additional domain license fulfilled from verified payment',
    jsonb_build_object(
      'quantity', v_qty,
      'product_key', v_product,
      'currency', v_currency,
      'amount_minor', v_amount,
      'payment_ref', v_pay,
      'stripe_event_id', v_evt,
      'stripe_invoice_id', v_inv,
      'payment_event_id', v_pe.id,
      'idempotency_key', v_key,
      'purchased_before', v_purchased_before,
      'purchased_after', v_purchased_after
    )
  );

  update public.domain_license_fulfillment_ledger
  set result = jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'quantity', v_qty,
    'purchased_licenses', v_purchased_after,
    'payment_event_id', v_pe.id
  )
  where id = v_ledger_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'quantity', v_qty,
    'purchased_licenses', v_purchased_after,
    'payment_event_id', v_pe.id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3) Platform admin capacity provision (no revenue)
-- ---------------------------------------------------------------------------
create or replace function public.admin_provision_domain_license_capacity(
  p_organization_id uuid,
  p_quantity integer,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_qty integer := coalesce(p_quantity, 0);
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_existing public.domain_license_fulfillment_ledger%rowtype;
  v_ledger_id uuid;
  v_purchased_after integer;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if v_qty < 1 or v_qty > 50 then
    raise exception 'quantity_invalid';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;

  select * into v_existing
  from public.domain_license_fulfillment_ledger
  where organization_id = p_organization_id and idempotency_key = v_key;
  if found then
    return coalesce(v_existing.result, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end if;

  begin
    insert into public.domain_license_fulfillment_ledger (
      organization_id, idempotency_key, product_key, quantity, currency, amount_minor,
      source, result
    ) values (
      p_organization_id, v_key, 'admin_domain_capacity', v_qty, 'n/a', 0,
      'platform_admin', '{}'::jsonb
    )
    returning id into v_ledger_id;
  exception when unique_violation then
    select * into v_existing
    from public.domain_license_fulfillment_ledger
    where organization_id = p_organization_id and idempotency_key = v_key;
    return coalesce(v_existing.result, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end;

  insert into public.organization_domain_license_pool (organization_id, included_licenses, purchased_licenses)
  values (p_organization_id, 1, 0)
  on conflict (organization_id) do nothing;

  update public.organization_domain_license_pool
  set purchased_licenses = purchased_licenses + v_qty, updated_at = now()
  where organization_id = p_organization_id
  returning purchased_licenses into v_purchased_after;

  perform public._dl505_log(
    p_organization_id,
    null,
    'domain_license_admin_provisioned',
    null,
    'Domain capacity provisioned by Platform admin (no Stripe revenue)',
    jsonb_build_object(
      'quantity', v_qty,
      'reason', v_reason,
      'idempotency_key', v_key,
      'creates_revenue', false,
      'purchased_licenses', v_purchased_after
    )
  );

  update public.domain_license_fulfillment_ledger
  set result = jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'quantity', v_qty,
    'purchased_licenses', v_purchased_after,
    'source', 'admin_manual',
    'creates_revenue', false
  )
  where id = v_ledger_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'quantity', v_qty,
    'purchased_licenses', v_purchased_after,
    'source', 'admin_manual',
    'creates_revenue', false
  );
end;
$$;

revoke all on function public.fulfill_domain_license_purchase_from_verified_payment(
  uuid, integer, text, text, bigint, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.fulfill_domain_license_purchase_from_verified_payment(
  uuid, integer, text, text, bigint, text, text, text, text
) to service_role;

revoke all on function public.admin_provision_domain_license_capacity(
  uuid, integer, text, text
) from public, anon;
grant execute on function public.admin_provision_domain_license_capacity(
  uuid, integer, text, text
) to authenticated;

-- POSTFLIGHT
--   perform_domain_license_action purchase → {ok:false,error:payment_not_confirmed}
--   pool counts unchanged until authorized fulfill/admin call
--   anon/authenticated cannot execute fulfill (permission denied)
--   duplicate idempotency_key returns idempotent=true without double increment
