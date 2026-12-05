-- CANDIDATE ONLY — SQL_APPLY=NO until exact owner Staging YES.
-- Configurable attribution policy storage (proposal only).
-- ECONOMIC_ACTIVATION locked to not_activated — 30-day window is optional proposal, not approved permanent policy.
-- Does NOT credit commissions, does NOT call ledger writers, does NOT enable evaluateCicAttributionEligibility for ledger.
-- Staging: auedugihkduoaikfusqe

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
end
$preflight$;

create table if not exists public.sales_partner_attribution_policy (
  program_id uuid primary key,
  owner_tenant_id uuid not null,
  policy_version text not null default 'proposal_v1',
  economic_activation text not null default 'not_activated'
    check (economic_activation = 'not_activated'),
  touch_model text not null default 'last_eligible_click'
    check (touch_model in ('first_eligible_click', 'last_eligible_click')),
  -- null = unset proposal (not an approved permanent window).
  window_days integer
    check (window_days is null or (window_days > 0 and window_days <= 365)),
  require_consent boolean not null default true,
  require_checkout_metadata boolean not null default true,
  commission_from_click_alone boolean not null default false
    check (commission_from_click_alone = false),
  commission_from_payment_alone boolean not null default false
    check (commission_from_payment_alone = false),
  require_verified_order_lines boolean not null default true,
  allow_cross_device boolean not null default false,
  duplicate_event_policy text not null default 'dedupe_by_provider_event_id',
  refund_chargeback_policy text not null default 'audit_counter_entry_preserve_history',
  conflict_policy text not null default 'hold_for_manual_review',
  notes text,
  updated_at timestamptz not null default now(),
  updated_by_auth_user_id uuid
);

revoke all on table public.sales_partner_attribution_policy from public, anon, authenticated;
alter table public.sales_partner_attribution_policy enable row level security;

create or replace function public.get_sales_partner_attribution_policy(
  p_program_key text default 'tenant_commercial'
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
  v_row public.sales_partner_attribution_policy%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_attribution_policy p
  where p.program_id = v_program
    and p.owner_tenant_id = v_org;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'program_id', v_program,
      'policy', jsonb_build_object(
        'policy_version', 'proposal_v1',
        'economic_activation', 'not_activated',
        'touch_model', 'last_eligible_click',
        'window_days', null,
        'require_consent', true,
        'require_checkout_metadata', true,
        'commission_from_click_alone', false,
        'commission_from_payment_alone', false,
        'require_verified_order_lines', true,
        'allow_cross_device', false,
        'duplicate_event_policy', 'dedupe_by_provider_event_id',
        'refund_chargeback_policy', 'audit_counter_entry_preserve_history',
        'conflict_policy', 'hold_for_manual_review',
        'persisted', false
      )
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'policy', jsonb_build_object(
      'policy_version', v_row.policy_version,
      'economic_activation', v_row.economic_activation,
      'touch_model', v_row.touch_model,
      'window_days', v_row.window_days,
      'require_consent', v_row.require_consent,
      'require_checkout_metadata', v_row.require_checkout_metadata,
      'commission_from_click_alone', v_row.commission_from_click_alone,
      'commission_from_payment_alone', v_row.commission_from_payment_alone,
      'require_verified_order_lines', v_row.require_verified_order_lines,
      'allow_cross_device', v_row.allow_cross_device,
      'duplicate_event_policy', v_row.duplicate_event_policy,
      'refund_chargeback_policy', v_row.refund_chargeback_policy,
      'conflict_policy', v_row.conflict_policy,
      'notes', v_row.notes,
      'updated_at', v_row.updated_at,
      'persisted', true
    )
  );
end;
$function$;

create or replace function public.upsert_sales_partner_attribution_policy(
  p_program_key text,
  p_touch_model text,
  p_window_days integer,
  p_notes text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
  v_touch text;
  v_window integer;
  v_row public.sales_partner_attribution_policy%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_touch := lower(trim(coalesce(p_touch_model, 'last_eligible_click')));
  if v_touch not in ('first_eligible_click', 'last_eligible_click') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_touch_model', 'persisted', false);
  end if;

  v_window := p_window_days;
  if v_window is not null and (v_window <= 0 or v_window > 365) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_window_days', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  insert into public.sales_partner_attribution_policy (
    program_id, owner_tenant_id, policy_version, economic_activation,
    touch_model, window_days, notes, updated_at, updated_by_auth_user_id
  ) values (
    v_program, v_org, 'proposal_v1', 'not_activated',
    v_touch, v_window, nullif(trim(coalesce(p_notes, '')), ''), now(), auth.uid()
  )
  on conflict (program_id) do update
    set touch_model = excluded.touch_model,
        window_days = excluded.window_days,
        notes = excluded.notes,
        economic_activation = 'not_activated',
        updated_at = now(),
        updated_by_auth_user_id = auth.uid()
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'economic_activation', 'not_activated',
    'policy', jsonb_build_object(
      'touch_model', v_row.touch_model,
      'window_days', v_row.window_days,
      'economic_activation', v_row.economic_activation
    )
  );
end;
$function$;

revoke all on function public.get_sales_partner_attribution_policy(text) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_attribution_policy(text, text, integer, text, text)
  from public, anon, authenticated;

grant execute on function public.get_sales_partner_attribution_policy(text) to authenticated;
grant execute on function public.upsert_sales_partner_attribution_policy(text, text, integer, text, text)
  to authenticated;
grant execute on function public.get_sales_partner_attribution_policy(text) to service_role;
grant execute on function public.upsert_sales_partner_attribution_policy(text, text, integer, text, text)
  to service_role;

commit;
