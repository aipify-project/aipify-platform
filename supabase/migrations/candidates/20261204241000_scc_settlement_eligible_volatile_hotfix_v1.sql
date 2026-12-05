-- HOTFIX — Staging/Production candidate after integrity V2.
-- Fixes: SELECT FOR SHARE is illegal in STABLE function
--   public._sp_merchant_conversion_settlement_eligible
-- Does NOT change sealed V2 file bytes (SHA 3bb39be8…).
-- Replace helper as VOLATILE with identical eligibility rules.
-- Depends: V2 already applied (eligible function exists).

begin;

do $dep$
begin
  if to_regprocedure('public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text)') is null then
    raise exception 'dependency_missing_eligible_helper_apply_v2_first' using errcode = 'P0001';
  end if;
end;
$dep$;

create or replace function public._sp_merchant_conversion_settlement_eligible(
  p_owner_tenant_id uuid,
  p_program_id uuid,
  p_conversion_event_id uuid,
  p_seller_membership_id uuid,
  p_currency text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_row public.sales_partner_merchant_conversion_events%rowtype;
begin
  select * into v_row
  from public.sales_partner_merchant_conversion_events e
  where e.id = p_conversion_event_id
    and e.owner_tenant_id = p_owner_tenant_id
    and e.program_id = p_program_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'conversion_not_found');
  end if;
  if v_row.seller_membership_id is distinct from p_seller_membership_id then
    return jsonb_build_object('ok', false, 'reason', 'seller_mismatch');
  end if;
  if v_row.currency is distinct from p_currency then
    return jsonb_build_object('ok', false, 'reason', 'currency_mismatch');
  end if;
  if coalesce(v_row.commission_minor, 0) <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'commission_not_positive');
  end if;
  if v_row.status is distinct from 'earned' then
    return jsonb_build_object('ok', false, 'reason', 'commission_not_earned', 'status', v_row.status);
  end if;
  if v_row.event_kind not in ('order_paid', 'subscription_invoice_paid') then
    return jsonb_build_object('ok', false, 'reason', 'event_kind_not_payable', 'event_kind', v_row.event_kind);
  end if;
  if exists (
    select 1
    from public.sales_partner_merchant_conversion_events adj
    where adj.owner_tenant_id = p_owner_tenant_id
      and adj.program_id = p_program_id
      and adj.provider_order_id = v_row.provider_order_id
      and adj.id is distinct from v_row.id
      and adj.event_kind in (
        'order_refunded',
        'order_partial_refund',
        'order_cancelled',
        'chargeback'
      )
      and adj.occurred_at >= v_row.occurred_at
  ) then
    return jsonb_build_object('ok', false, 'reason', 'refund_or_adjustment_blocks_settlement');
  end if;
  if exists (
    select 1
    from public.sales_partner_merchant_settlement_lines l
    where l.owner_tenant_id = p_owner_tenant_id
      and l.program_id = p_program_id
      and l.conversion_event_id = p_conversion_event_id
      and l.line_status in ('reserved', 'paid_locked')
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already_reserved_or_paid');
  end if;

  return jsonb_build_object(
    'ok', true,
    'commission_minor', v_row.commission_minor,
    'currency', v_row.currency,
    'conversion_event_id', v_row.id
  );
end;
$function$;

revoke all on function public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
-- Keep helper internal; writers call it. No grant to authenticated.

commit;
