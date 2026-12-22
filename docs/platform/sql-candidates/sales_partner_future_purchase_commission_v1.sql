-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact file.
-- Accidental execution stops before any schema change.

do $$
begin
  raise exception 'APPLY_BLOCKED sales_partner_future_purchase_commission_v1';
end $$;

-- Scope
-- 1. Store a configurable future-purchase commission model per seller program.
-- 2. Keep economic activation locked to not_activated.
-- 3. Do not invent rates, durations, or Aipify defaults.
-- 4. Do not rewrite historical attributions, sales, or ledger rows.
-- 5. Do not replace csp_apply_paid_period_event in this candidate.
-- Existing programs without a stored model keep the already approved policy.

alter table if exists public.sales_partner_attribution_policy
  add column if not exists future_purchase_model text,
  add column if not exists future_purchase_status text not null default 'not_configured',
  add column if not exists future_purchase_duration_value integer,
  add column if not exists future_purchase_duration_unit text,
  add column if not exists future_purchase_duration_start text,
  add column if not exists future_purchase_duration_open_ended boolean not null default false,
  add column if not exists future_purchase_renewal_choice text;

alter table if exists public.sales_partner_attribution_policy
  drop constraint if exists sales_partner_attribution_policy_future_purchase_model_check;

alter table if exists public.sales_partner_attribution_policy
  add constraint sales_partner_attribution_policy_future_purchase_model_check
  check (
    future_purchase_model is null
    or future_purchase_model in (
      'first_qualifying_purchase_only',
      'new_products_and_subscriptions',
      'all_qualifying_purchases',
      'valid_seller_link_only'
    )
  );

alter table if exists public.sales_partner_attribution_policy
  drop constraint if exists sales_partner_attribution_policy_future_purchase_status_check;

alter table if exists public.sales_partner_attribution_policy
  add constraint sales_partner_attribution_policy_future_purchase_status_check
  check (
    future_purchase_status in ('not_configured', 'draft', 'published', 'invalid')
  );

alter table if exists public.sales_partner_attribution_policy
  drop constraint if exists sales_partner_attribution_policy_future_purchase_duration_unit_check;

alter table if exists public.sales_partner_attribution_policy
  add constraint sales_partner_attribution_policy_future_purchase_duration_unit_check
  check (
    future_purchase_duration_unit is null
    or future_purchase_duration_unit in ('day', 'month', 'year')
  );

alter table if exists public.sales_partner_attribution_policy
  drop constraint if exists sales_partner_attribution_policy_future_purchase_duration_start_check;

alter table if exists public.sales_partner_attribution_policy
  add constraint sales_partner_attribution_policy_future_purchase_duration_start_check
  check (
    future_purchase_duration_start is null
    or future_purchase_duration_start in (
      'established_relation',
      'first_qualifying_purchase'
    )
  );

alter table if exists public.sales_partner_attribution_policy
  drop constraint if exists sales_partner_attribution_policy_future_purchase_duration_value_check;

alter table if exists public.sales_partner_attribution_policy
  add constraint sales_partner_attribution_policy_future_purchase_duration_value_check
  check (
    future_purchase_duration_value is null
    or future_purchase_duration_value > 0
  );

create table if not exists public.csp_future_purchase_commission_policy (
  id text primary key default 'aipify',
  policy_version text not null default 'unpublished',
  economic_activation text not null default 'not_activated'
    check (economic_activation = 'not_activated'),
  future_purchase_model text
    check (
      future_purchase_model is null
      or future_purchase_model in (
        'first_qualifying_purchase_only',
        'new_products_and_subscriptions',
        'all_qualifying_purchases',
        'valid_seller_link_only'
      )
    ),
  future_purchase_status text not null default 'not_configured'
    check (future_purchase_status in ('not_configured', 'draft', 'published', 'invalid')),
  future_purchase_duration_value integer
    check (
      future_purchase_duration_value is null
      or future_purchase_duration_value > 0
    ),
  future_purchase_duration_unit text
    check (
      future_purchase_duration_unit is null
      or future_purchase_duration_unit in ('day', 'month', 'year')
    ),
  future_purchase_duration_start text
    check (
      future_purchase_duration_start is null
      or future_purchase_duration_start in (
        'established_relation',
        'first_qualifying_purchase'
      )
    ),
  future_purchase_duration_open_ended boolean not null default false,
  future_purchase_renewal_choice text
    check (
      future_purchase_renewal_choice is null
      or future_purchase_renewal_choice in (
        'no_renewal_commission',
        'renewal_after_configured_rule'
      )
    ),
  updated_at timestamptz not null default now(),
  updated_by_auth_user_id uuid
);

revoke all on table public.csp_future_purchase_commission_policy from public, anon, authenticated;
alter table public.csp_future_purchase_commission_policy enable row level security;

create or replace function public.get_sales_partner_future_purchase_commission_policy(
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
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;
  if to_regclass('public.sales_partner_attribution_policy') is null then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'economic_activation', 'not_activated',
      'future_purchase', jsonb_build_object('status', 'not_configured')
    );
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
      'persisted', false,
      'economic_activation', 'not_activated',
      'future_purchase', jsonb_build_object('status', 'not_configured')
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', v_row.future_purchase_model is not null,
    'economic_activation', 'not_activated',
    'policy_version', v_row.policy_version,
    'future_purchase', jsonb_build_object(
      'model', v_row.future_purchase_model,
      'status', coalesce(v_row.future_purchase_status, 'not_configured'),
      'duration_value', v_row.future_purchase_duration_value,
      'duration_unit', v_row.future_purchase_duration_unit,
      'duration_start', v_row.future_purchase_duration_start,
      'duration_open_ended', coalesce(v_row.future_purchase_duration_open_ended, false),
      'renewal_choice', v_row.future_purchase_renewal_choice,
      'policy_version', v_row.policy_version,
      'economic_activation', 'not_activated',
      'persisted', v_row.future_purchase_model is not null
    )
  );
end;
$function$;

create or replace function public.upsert_sales_partner_future_purchase_commission_policy(
  p_program_key text,
  p_model text,
  p_duration_value integer,
  p_duration_unit text,
  p_duration_start text,
  p_duration_open_ended boolean,
  p_renewal_choice text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
begin
  if auth.uid() is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_model is null or p_model not in (
    'first_qualifying_purchase_only',
    'new_products_and_subscriptions',
    'all_qualifying_purchases',
    'valid_seller_link_only'
  ) then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_future_purchase_model');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  insert into public.sales_partner_attribution_policy (
    program_id,
    owner_tenant_id,
    future_purchase_model,
    future_purchase_status,
    future_purchase_duration_value,
    future_purchase_duration_unit,
    future_purchase_duration_start,
    future_purchase_duration_open_ended,
    future_purchase_renewal_choice,
    updated_at,
    updated_by_auth_user_id
  ) values (
    v_program,
    v_org,
    p_model,
    'draft',
    p_duration_value,
    p_duration_unit,
    p_duration_start,
    coalesce(p_duration_open_ended, false),
    p_renewal_choice,
    now(),
    auth.uid()
  )
  on conflict (program_id) do update
    set future_purchase_model = excluded.future_purchase_model,
        future_purchase_status = 'draft',
        future_purchase_duration_value = excluded.future_purchase_duration_value,
        future_purchase_duration_unit = excluded.future_purchase_duration_unit,
        future_purchase_duration_start = excluded.future_purchase_duration_start,
        future_purchase_duration_open_ended = excluded.future_purchase_duration_open_ended,
        future_purchase_renewal_choice = excluded.future_purchase_renewal_choice,
        updated_at = now(),
        updated_by_auth_user_id = auth.uid()
    where public.sales_partner_attribution_policy.owner_tenant_id = v_org;

  return public.get_sales_partner_future_purchase_commission_policy(p_program_key);
end;
$function$;

create or replace function public.get_csp_future_purchase_commission_policy()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_row public.csp_future_purchase_commission_policy%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  select * into v_row
  from public.csp_future_purchase_commission_policy
  where id = 'aipify';
  if not found then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'economic_activation', 'not_activated',
      'future_purchase', jsonb_build_object('status', 'not_configured')
    );
  end if;
  return jsonb_build_object(
    'ok', true,
    'persisted', v_row.future_purchase_model is not null,
    'economic_activation', 'not_activated',
    'policy_version', v_row.policy_version,
    'future_purchase', jsonb_build_object(
      'model', v_row.future_purchase_model,
      'status', v_row.future_purchase_status,
      'duration_value', v_row.future_purchase_duration_value,
      'duration_unit', v_row.future_purchase_duration_unit,
      'duration_start', v_row.future_purchase_duration_start,
      'duration_open_ended', v_row.future_purchase_duration_open_ended,
      'renewal_choice', v_row.future_purchase_renewal_choice,
      'policy_version', v_row.policy_version,
      'economic_activation', 'not_activated',
      'persisted', v_row.future_purchase_model is not null
    )
  );
end;
$function$;

create or replace function public.upsert_csp_future_purchase_commission_policy(
  p_model text,
  p_duration_value integer,
  p_duration_unit text,
  p_duration_start text,
  p_duration_open_ended boolean,
  p_renewal_choice text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_platform_admin() then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_model is null or p_model not in (
    'first_qualifying_purchase_only',
    'new_products_and_subscriptions',
    'all_qualifying_purchases',
    'valid_seller_link_only'
  ) then
    return jsonb_build_object('ok', false, 'persisted', false, 'reason', 'invalid_future_purchase_model');
  end if;

  insert into public.csp_future_purchase_commission_policy (
    id,
    future_purchase_model,
    future_purchase_status,
    future_purchase_duration_value,
    future_purchase_duration_unit,
    future_purchase_duration_start,
    future_purchase_duration_open_ended,
    future_purchase_renewal_choice,
    updated_at,
    updated_by_auth_user_id
  ) values (
    'aipify',
    p_model,
    'draft',
    p_duration_value,
    p_duration_unit,
    p_duration_start,
    coalesce(p_duration_open_ended, false),
    p_renewal_choice,
    now(),
    auth.uid()
  )
  on conflict (id) do update
    set future_purchase_model = excluded.future_purchase_model,
        future_purchase_status = 'draft',
        future_purchase_duration_value = excluded.future_purchase_duration_value,
        future_purchase_duration_unit = excluded.future_purchase_duration_unit,
        future_purchase_duration_start = excluded.future_purchase_duration_start,
        future_purchase_duration_open_ended = excluded.future_purchase_duration_open_ended,
        future_purchase_renewal_choice = excluded.future_purchase_renewal_choice,
        updated_at = now(),
        updated_by_auth_user_id = auth.uid();

  return public.get_csp_future_purchase_commission_policy();
end;
$function$;

revoke all on function public.get_sales_partner_future_purchase_commission_policy(text) from public, anon;
revoke all on function public.upsert_sales_partner_future_purchase_commission_policy(text, text, integer, text, text, boolean, text, text) from public, anon;
revoke all on function public.get_csp_future_purchase_commission_policy() from public, anon;
revoke all on function public.upsert_csp_future_purchase_commission_policy(text, integer, text, text, boolean, text, text) from public, anon;
grant execute on function public.get_sales_partner_future_purchase_commission_policy(text) to authenticated;
grant execute on function public.upsert_sales_partner_future_purchase_commission_policy(text, text, integer, text, text, boolean, text, text) to authenticated;
grant execute on function public.get_csp_future_purchase_commission_policy() to authenticated;
grant execute on function public.upsert_csp_future_purchase_commission_policy(text, integer, text, text, boolean, text, text) to authenticated;
