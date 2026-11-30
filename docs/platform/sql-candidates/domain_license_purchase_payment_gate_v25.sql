-- SUPERSEDED — DO NOT APPLY
-- Replaced by: domain_license_purchase_payment_gate_v25_secure.sql
-- Token: YES_V25_DOMAIN_PURCHASE_PAYMENT_GATE_SECURE
-- Reason: purchase branch was comment-only; SECURITY DEFINER used current_user;
--   payment evidence not bound; grants incomplete.
--
-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_V25_DOMAIN_PURCHASE_PAYMENT_GATE (REVOKED)
-- Environment: Production Core qbcqoixhrvhnuwphefvw
--
-- PURPOSE
-- 1) Add verified-payment and Platform-admin domain capacity expansion RPCs.
-- 2) Require a companion patch of perform_domain_license_action purchase branch
--    (see PATCH note below) so customer authenticated purchase_domain_license
--    can no longer increment purchased_licenses without payment.
--
-- PRESERVE
-- Existing pool rows and domain_license_audit_logs. No domain removals.
-- Historical audits remain immutable.
--
-- PREFLIGHT
--   select count(*) from public.organization_domain_license_pool;
--   select count(*) from public.domain_license_audit_logs;
--   select to_regprocedure('public.fulfill_domain_license_purchase_from_verified_payment(uuid,integer,text,text,text,text)') is null;
--   select to_regprocedure('public.admin_provision_domain_license_capacity(uuid,integer,text,text)') is null;

-- ---------------------------------------------------------------------------
-- PATCH NOTE (required with this YES — merge into live perform_domain_license_action)
-- Replace ONLY the purchase_domain_license branch with:
--
--   elsif p_action_type = 'purchase_domain_license' then
--     perform public._dl505_log(
--       v_org_id, null, 'domain_license_purchase_refused', null,
--       'Customer purchase_domain_license refused — payment or admin provisioning required',
--       coalesce(p_payload, '{}'::jsonb)
--     );
--     return jsonb_build_object(
--       'ok', false,
--       'error', 'payment_not_confirmed',
--       'message', 'Domain capacity expansion requires verified payment fulfillment or Platform admin provisioning'
--     );
--
-- Keep create_domain / activate_domain / remove_domain / assign_user unchanged
-- from migration 20261850510000_domain_license_domain_pack_installation_engine_phase505a.sql.
-- ---------------------------------------------------------------------------

create or replace function public.fulfill_domain_license_purchase_from_verified_payment(
  p_organization_id uuid,
  p_quantity integer,
  p_payment_ref text,
  p_stripe_event_id text default null,
  p_stripe_invoice_id text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qty integer := coalesce(p_quantity, 0);
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_pay text := nullif(trim(coalesce(p_payment_ref, '')), '');
  v_evt text := nullif(trim(coalesce(p_stripe_event_id, '')), '');
  v_inv text := nullif(trim(coalesce(p_stripe_invoice_id, '')), '');
begin
  if not (
    coalesce(public.is_platform_admin(), false)
    or current_user in ('service_role', 'postgres')
  ) then
    raise exception 'forbidden';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if v_qty < 1 or v_qty > 50 then
    raise exception 'quantity_invalid';
  end if;
  if v_pay is null and v_evt is null and v_inv is null then
    raise exception 'payment_proof_required';
  end if;

  if v_key is not null and exists (
    select 1 from public.domain_license_audit_logs
    where organization_id = p_organization_id
      and action = 'domain_license_purchased_verified'
      and payload->>'idempotency_key' = v_key
  ) then
    return jsonb_build_object('ok', true, 'idempotent', true, 'idempotency_key', v_key);
  end if;

  insert into public.organization_domain_license_pool (organization_id, included_licenses, purchased_licenses)
  values (p_organization_id, 1, 0)
  on conflict (organization_id) do nothing;

  update public.organization_domain_license_pool
  set purchased_licenses = purchased_licenses + v_qty, updated_at = now()
  where organization_id = p_organization_id;

  perform public._dl505_log(
    p_organization_id,
    null,
    'domain_license_purchased_verified',
    null,
    'Additional domain license fulfilled from verified payment',
    jsonb_build_object(
      'quantity', v_qty,
      'payment_ref', v_pay,
      'stripe_event_id', v_evt,
      'stripe_invoice_id', v_inv,
      'idempotency_key', v_key
    )
  );

  return jsonb_build_object('ok', true, 'idempotent', false, 'quantity', v_qty);
end;
$$;

create or replace function public.admin_provision_domain_license_capacity(
  p_organization_id uuid,
  p_quantity integer,
  p_reason text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qty integer := coalesce(p_quantity, 0);
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
begin
  if not coalesce(public.is_platform_admin(), false) then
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

  if v_key is not null and exists (
    select 1 from public.domain_license_audit_logs
    where organization_id = p_organization_id
      and action = 'domain_license_admin_provisioned'
      and payload->>'idempotency_key' = v_key
  ) then
    return jsonb_build_object('ok', true, 'idempotent', true, 'idempotency_key', v_key);
  end if;

  insert into public.organization_domain_license_pool (organization_id, included_licenses, purchased_licenses)
  values (p_organization_id, 1, 0)
  on conflict (organization_id) do nothing;

  update public.organization_domain_license_pool
  set purchased_licenses = purchased_licenses + v_qty, updated_at = now()
  where organization_id = p_organization_id;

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
      'creates_revenue', false
    )
  );

  return jsonb_build_object('ok', true, 'idempotent', false, 'quantity', v_qty, 'source', 'admin_manual');
end;
$$;

revoke all on function public.fulfill_domain_license_purchase_from_verified_payment(uuid, integer, text, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_provision_domain_license_capacity(uuid, integer, text, text) from public, anon, authenticated;

-- POSTFLIGHT
--   New RPCs present; pool counts unchanged until an authorized call.
--   After purchase-branch patch: customer purchase_domain_license returns payment_not_confirmed.
