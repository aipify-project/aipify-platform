-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_PRODUCTION_CSP_COMMISSION_RECURRING_PERIOD_SETTLEMENT_V5_1
-- Staging: auedugihkduoaikfusqe first
-- Depends on: csp_commission_terms_driven_settlement_v5.sql
--
-- Delta:
-- 1) Independent recurring_start_period + recurring_max_periods terms
-- 2) Per-period refund reversal (preserve other period earnings)
-- 3) Multi-period / multi-settlement compatible ledger keys (unchanged period keys)
-- 4) Backfill NULL snapshot_earning_trigger only — never rewrite set triggers
-- 5) Protect: allow one-time null→value backfill; immutable once set

begin;

-- ---------------------------------------------------------------------------
-- Columns: rate versions + sale snapshots
-- ---------------------------------------------------------------------------
alter table public.csp_variant_commission_rate_versions
  add column if not exists recurring_start_period integer not null default 1;

alter table public.csp_variant_commission_rate_versions
  add column if not exists recurring_max_periods integer;

alter table public.csp_commission_rate_versions
  add column if not exists recurring_start_period integer not null default 1;

alter table public.csp_commission_rate_versions
  add column if not exists recurring_max_periods integer;

do $chk$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'csp_variant_commission_recurring_start_chk'
  ) then
    alter table public.csp_variant_commission_rate_versions
      add constraint csp_variant_commission_recurring_start_chk
      check (recurring_start_period >= 1);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'csp_variant_commission_recurring_max_chk'
  ) then
    alter table public.csp_variant_commission_rate_versions
      add constraint csp_variant_commission_recurring_max_chk
      check (recurring_max_periods is null or recurring_max_periods >= 1);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'csp_commission_rate_recurring_start_chk'
  ) then
    alter table public.csp_commission_rate_versions
      add constraint csp_commission_rate_recurring_start_chk
      check (recurring_start_period >= 1);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'csp_commission_rate_recurring_max_chk'
  ) then
    alter table public.csp_commission_rate_versions
      add constraint csp_commission_rate_recurring_max_chk
      check (recurring_max_periods is null or recurring_max_periods >= 1);
  end if;
end;
$chk$;

alter table public.csp_qualified_sales
  add column if not exists snapshot_recurring_start_period integer;

alter table public.csp_qualified_sales
  add column if not exists snapshot_recurring_max_periods integer;

comment on column public.csp_variant_commission_rate_versions.recurring_start_period is
  'First paid period ordinal that earns under every_qualifying_payment. Independent of one-time triggers.';
comment on column public.csp_variant_commission_rate_versions.recurring_max_periods is
  'Max number of earning periods under every_qualifying_payment. NULL = unlimited.';

-- Multi-period settlements: one sale may appear on multiple monthly settlements
-- (one line per paid period). Replace one-sale-one-settlement unique.
alter table public.csp_settlement_lines
  add column if not exists period_ordinal integer not null default 0;

alter table public.csp_settlement_lines
  drop constraint if exists csp_settlement_lines_qualified_sale_id_key;

create unique index if not exists csp_settlement_lines_sale_period_uidx
  on public.csp_settlement_lines (qualified_sale_id, period_ordinal);

comment on column public.csp_settlement_lines.period_ordinal is
  'Paid period ordinal for recurring commission lines. 0 = one-time / unspecified.';


-- ---------------------------------------------------------------------------
-- Backfill NULL snapshot triggers only (preserve agreed V3/V4 snapshots)
-- Protect allows null→value once; never rewrite non-null triggers.
-- ---------------------------------------------------------------------------
create or replace function public._csp_protect_sale_snapshot()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.snapshot_amount is not null and (
       new.snapshot_amount is distinct from old.snapshot_amount
    or new.snapshot_currency is distinct from old.snapshot_currency
    or new.snapshot_rate_version_id is distinct from old.snapshot_rate_version_id
    or new.snapshot_variant_rate_version_id is distinct from old.snapshot_variant_rate_version_id
    or new.snapshot_model is distinct from old.snapshot_model
    or new.snapshot_rate_pct is distinct from old.snapshot_rate_pct
    or new.snapshot_net_ex_vat is distinct from old.snapshot_net_ex_vat
    or new.snapshot_variant_key is distinct from old.snapshot_variant_key
    or (
         old.snapshot_earning_trigger is not null
         and new.snapshot_earning_trigger is distinct from old.snapshot_earning_trigger
       )
    or (
         old.snapshot_recurring is true
         and new.snapshot_recurring is distinct from old.snapshot_recurring
       )
    or (
         old.snapshot_recurring_start_period is not null
         and new.snapshot_recurring_start_period is distinct from old.snapshot_recurring_start_period
       )
    or (
         old.snapshot_recurring_max_periods is not null
         and new.snapshot_recurring_max_periods is distinct from old.snapshot_recurring_max_periods
       )
    or new.first_confirmed_at is distinct from old.first_confirmed_at
  ) then
    raise exception 'csp_snapshot_immutable: commission snapshot cannot change after first confirmed sale'
      using errcode = '42501';
  end if;
  -- Disallow clearing a set trigger
  if old.snapshot_earning_trigger is not null and new.snapshot_earning_trigger is null then
    raise exception 'csp_snapshot_immutable: earning_trigger cannot be cleared'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Infer only when trigger is still NULL. Prefer rate-version terms, then
-- sale status / ledger shape, then V3/V4 legacy defaults. Never overwrite set triggers.
update public.csp_qualified_sales qs
set snapshot_earning_trigger = case
  when qs.snapshot_recurring is true then 'every_qualifying_payment'
  when qs.status = 'registered_awaiting_second_payment' then 'second_distinct_paid_period'
  when exists (
    select 1 from public.csp_commission_ledger l
    where l.qualified_sale_id = qs.id
      and l.idempotency_key like ('csp:earned:' || qs.id::text || ':period:%')
  ) then 'every_qualifying_payment'
  when qs.snapshot_variant_rate_version_id is not null then
    coalesce(
      (select nullif(r.earning_trigger, '') from public.csp_variant_commission_rate_versions r
       where r.id = qs.snapshot_variant_rate_version_id),
      case
        when exists (
          select 1 from public.csp_variant_commission_rate_versions r
          where r.id = qs.snapshot_variant_rate_version_id
            and r.billing_interval = 'month'
        ) then 'second_distinct_paid_period'
        else 'first_confirmed_payment'
      end
    )
  when qs.snapshot_rate_version_id is not null then
    coalesce(
      (select nullif(r.earning_trigger, '') from public.csp_commission_rate_versions r
       where r.id = qs.snapshot_rate_version_id),
      case
        when qs.paid_periods_count >= 2 then 'second_distinct_paid_period'
        else 'first_confirmed_payment'
      end
    )
  when qs.paid_periods_count >= 2
       and qs.status in ('earned','approved_for_payout','queued_for_payout','paid','reversed')
    then 'second_distinct_paid_period'
  else 'first_confirmed_payment'
end,
snapshot_recurring = case
  when qs.snapshot_recurring is true then true
  when exists (
    select 1 from public.csp_commission_ledger l
    where l.qualified_sale_id = qs.id
      and l.idempotency_key like ('csp:earned:' || qs.id::text || ':period:%')
  ) then true
  else qs.snapshot_recurring
end
where qs.snapshot_amount is not null
  and qs.snapshot_earning_trigger is null;

-- Default start period on existing recurring snapshots lacking start
update public.csp_qualified_sales qs
set snapshot_recurring_start_period = 1
where qs.snapshot_amount is not null
  and qs.snapshot_recurring is true
  and qs.snapshot_recurring_start_period is null;

-- ---------------------------------------------------------------------------
-- Upsert: additive optional recurring start/max (defaults preserve V5 callers)
-- ---------------------------------------------------------------------------
drop function if exists public.upsert_csp_variant_commission_rate(
  uuid, text, text, text, text, numeric, numeric, boolean, timestamptz, uuid, text, text
);

create or replace function public.upsert_csp_variant_commission_rate(
  p_product_id uuid,
  p_variant_key text,
  p_billing_interval text,
  p_model text,
  p_currency text,
  p_amount numeric,
  p_rate_pct numeric,
  p_active boolean default true,
  p_effective_from timestamptz default null,
  p_supersedes_id uuid default null,
  p_notes text default null,
  p_earning_trigger text default null,
  p_recurring_start_period integer default 1,
  p_recurring_max_periods integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_product public.csp_sales_products%rowtype;
  v_key text := btrim(coalesce(p_variant_key, ''));
  v_interval text := btrim(coalesce(p_billing_interval, ''));
  v_model text := lower(btrim(coalesce(p_model, '')));
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_effective timestamptz := coalesce(p_effective_from, now());
  v_basis text := null;
  v_trigger text := lower(btrim(coalesce(p_earning_trigger, '')));
  v_start integer := coalesce(p_recurring_start_period, 1);
  v_max integer := p_recurring_max_periods;
  v_existing public.csp_variant_commission_rate_versions%rowtype;
  v_id uuid;
begin
  if v_uid is null or not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;
  if p_product_id is null then raise exception 'product_id_required'; end if;
  select * into v_product from public.csp_sales_products where id = p_product_id;
  if not found then raise exception 'unknown_product_id'; end if;
  if v_key = '' then raise exception 'variant_key_required'; end if;
  if v_interval not in ('month', 'year', 'one_time') then raise exception 'invalid_billing_interval'; end if;
  if v_model not in ('fixed', 'percent') then raise exception 'invalid_commission_model'; end if;
  if v_currency !~ '^[A-Z]{3}$' then raise exception 'invalid_currency'; end if;
  if v_trigger not in (
    'first_confirmed_payment', 'second_distinct_paid_period',
    'every_qualifying_payment', 'none'
  ) then
    raise exception 'earning_trigger_required';
  end if;
  if v_start < 1 then raise exception 'invalid_recurring_start_period'; end if;
  if v_max is not null and v_max < 1 then raise exception 'invalid_recurring_max_periods'; end if;

  if not exists (
    select 1 from public.csp_product_variants v
    where v.product_key = v_product.product_key and v.variant_key = v_key
  ) then
    raise exception 'unknown_variant_key';
  end if;

  if v_model = 'fixed' then
    if p_amount is null or p_amount < 0 then raise exception 'fixed_amount_required'; end if;
    if p_rate_pct is not null then raise exception 'fixed_rejects_rate_pct'; end if;
  else
    if p_rate_pct is null or p_rate_pct < 0 or p_rate_pct > 100 then raise exception 'percent_rate_required'; end if;
    if p_amount is not null then raise exception 'percent_rejects_amount'; end if;
    v_basis := 'net_ex_vat_after_discount';
  end if;

  if p_supersedes_id is not null
     and not exists (
       select 1 from public.csp_variant_commission_rate_versions s
       where s.id = p_supersedes_id and s.product_id = p_product_id
         and s.variant_key = v_key and s.billing_interval = v_interval
     ) then
    raise exception 'invalid_supersedes_id';
  end if;

  select * into v_existing
  from public.csp_variant_commission_rate_versions
  where product_id = p_product_id and variant_key = v_key
    and billing_interval = v_interval and effective_from = v_effective;

  if found then
    if v_existing.model = v_model
       and v_existing.currency = v_currency
       and v_existing.active is not distinct from coalesce(p_active, true)
       and v_existing.amount is not distinct from (case when v_model = 'fixed' then p_amount else null end)
       and v_existing.rate_pct is not distinct from (case when v_model = 'percent' then p_rate_pct else null end)
       and v_existing.percent_basis is not distinct from v_basis
       and v_existing.earning_trigger is not distinct from v_trigger
       and v_existing.recurring_start_period is not distinct from v_start
       and v_existing.recurring_max_periods is not distinct from v_max
    then
      return jsonb_build_object(
        'ok', true, 'idempotent', true, 'id', v_existing.id,
        'earning_trigger', v_existing.earning_trigger,
        'recurring_start_period', v_existing.recurring_start_period,
        'recurring_max_periods', v_existing.recurring_max_periods,
        'settlement_activated', true
      );
    end if;
    raise exception 'rate_version_conflict_use_new_effective_from';
  end if;

  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, created_by, supersedes_id, notes,
    earning_trigger, recurring_start_period, recurring_max_periods
  ) values (
    p_product_id, v_key, v_interval, v_model,
    (case when v_model = 'fixed' then p_amount else null end),
    (case when v_model = 'percent' then p_rate_pct else null end),
    v_currency, v_basis, coalesce(p_active, true), v_effective, v_uid,
    p_supersedes_id, nullif(btrim(coalesce(p_notes, '')), ''),
    v_trigger, v_start, v_max
  )
  returning id into v_id;

  return jsonb_build_object(
    'ok', true, 'idempotent', false, 'id', v_id,
    'product_id', p_product_id, 'variant_key', v_key,
    'billing_interval', v_interval, 'model', v_model,
    'earning_trigger', v_trigger,
    'recurring_start_period', v_start,
    'recurring_max_periods', v_max,
    'settlement_activated', true
  );
end;
$$;

revoke all on function public.upsert_csp_variant_commission_rate(
  uuid, text, text, text, text, numeric, numeric, boolean, timestamptz, uuid, text, text, integer, integer
) from public, anon;
grant execute on function public.upsert_csp_variant_commission_rate(
  uuid, text, text, text, text, numeric, numeric, boolean, timestamptz, uuid, text, text, integer, integer
) to authenticated, service_role;

create or replace function public.get_effective_csp_variant_commission(
  p_product_id uuid,
  p_variant_key text,
  p_billing_interval text,
  p_at timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_at timestamptz := coalesce(p_at, now());
  v_row public.csp_variant_commission_rate_versions%rowtype;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;
  if p_product_id is null or btrim(coalesce(p_variant_key, '')) = '' then
    raise exception 'product_and_variant_required';
  end if;
  if p_billing_interval not in ('month', 'year', 'one_time') then
    raise exception 'invalid_billing_interval';
  end if;

  select * into v_row
  from public.csp_variant_commission_rate_versions r
  where r.product_id = p_product_id
    and r.variant_key = btrim(p_variant_key)
    and r.billing_interval = p_billing_interval
    and r.effective_from <= v_at
  order by r.effective_from desc
  limit 1;

  if not found then
    return jsonb_build_object('found', false, 'settlement_activated', true);
  end if;

  return jsonb_build_object(
    'found', true,
    'id', v_row.id,
    'product_id', v_row.product_id,
    'variant_key', v_row.variant_key,
    'billing_interval', v_row.billing_interval,
    'model', v_row.model,
    'amount', v_row.amount,
    'rate_pct', v_row.rate_pct,
    'currency', v_row.currency,
    'percent_basis', v_row.percent_basis,
    'earning_trigger', v_row.earning_trigger,
    'recurring_start_period', v_row.recurring_start_period,
    'recurring_max_periods', v_row.recurring_max_periods,
    'active', v_row.active,
    'effective_from', v_row.effective_from,
    'settlement_activated', true
  );
end;
$$;
create or replace function public.csp_apply_paid_period_event(p_payload jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_service boolean := public._csp_is_service_role();
  v_kind text;
  v_event_id text;
  v_type text;
  v_org uuid;
  v_key text;
  v_ord integer;
  v_raw text;
  v_interval text;
  v_variant_key text;
  v_variant_interval text;
  v_net numeric(12, 2);
  v_full_reversal boolean := true;
  v_refund_amount numeric(12, 2);
  v_attr public.csp_attributed_registrations%rowtype;
  v_prod public.csp_sales_products%rowtype;
  v_sale public.csp_qualified_sales%rowtype;
  v_rate public.csp_commission_rate_versions%rowtype;
  v_vrule public.csp_variant_commission_rate_versions%rowtype;
  v_trigger text;
  v_earn_at integer;
  v_recurring boolean := false;
  v_snap_amount numeric(12, 2);
  v_snap_currency text;
  v_snap_model text;
  v_snap_rate_pct numeric(8, 4);
  v_period_amount numeric(12, 2);
  v_new_count integer;
  v_outcome text;
  v_prev_status text;
  v_clawback boolean := false;
  v_review boolean := false;
  v_ledger_key text;
  v_recurring_start integer := 1;
  v_recurring_max integer := null;
  v_period_end integer;
  v_rev_amount numeric(12, 2);
  v_net_earned numeric(12, 2);
begin
  if not v_service and not (v_uid is not null and coalesce(public.is_platform_admin(), false)) then
    return jsonb_build_object('found', false, 'error', 'forbidden');
  end if;
  v_kind := case when v_service then 'system' else 'platform_admin' end;

  if jsonb_typeof(p_payload) is distinct from 'object' then
    return jsonb_build_object('found', false, 'error', 'invalid_payload');
  end if;

  v_event_id := btrim(coalesce(p_payload ->> 'eventId', p_payload ->> 'event_id', ''));
  if length(v_event_id) < 1 or length(v_event_id) > 200 then
    return jsonb_build_object('found', false, 'error', 'event_id_required');
  end if;

  v_type := lower(btrim(coalesce(p_payload ->> 'eventType', p_payload ->> 'event_type', '')));
  if v_type not in ('paid_period','refund','chargeback') then
    return jsonb_build_object('found', false, 'error', 'invalid_event_type');
  end if;

  begin
    v_org := coalesce(p_payload ->> 'customerOrgId', p_payload ->> 'customer_org_id')::uuid;
  exception when others then
    return jsonb_build_object('found', false, 'error', 'invalid_customer_org_id');
  end;
  if v_org is null then
    return jsonb_build_object('found', false, 'error', 'invalid_customer_org_id');
  end if;

  v_key := lower(btrim(coalesce(p_payload ->> 'productKey', p_payload ->> 'product_key', '')));
  if v_key = '' then
    return jsonb_build_object('found', false, 'error', 'product_key_required');
  end if;

  v_variant_key := nullif(btrim(coalesce(p_payload ->> 'variantKey', p_payload ->> 'variant_key', '')), '');

  v_interval := lower(btrim(coalesce(p_payload ->> 'billingInterval', p_payload ->> 'billing_interval', 'monthly')));
  if v_interval in ('annual', 'year', 'yearly') then
    v_interval := 'annual';
    v_variant_interval := 'year';
  elsif v_interval in ('one_time', 'onetime', 'once') then
    v_interval := 'one_time';
    v_variant_interval := 'one_time';
  else
    v_interval := 'monthly';
    v_variant_interval := 'month';
  end if;

  begin
    v_net := nullif(
      btrim(coalesce(
        p_payload ->> 'netExVatAfterDiscount',
        p_payload ->> 'net_ex_vat_after_discount',
        ''
      )),
      ''
    )::numeric(12, 2);
  exception when others then
    return jsonb_build_object('found', false, 'error', 'invalid_net_ex_vat_after_discount');
  end;
  if v_net is not null and v_net < 0 then
    return jsonb_build_object('found', false, 'error', 'invalid_net_ex_vat_after_discount');
  end if;

  -- Partial refund: full=false OR refundAmount < snapshot
  if p_payload ? 'full' then
    begin
      v_full_reversal := coalesce((p_payload ->> 'full')::boolean, true);
    exception when others then
      v_full_reversal := true;
    end;
  end if;
  begin
    v_refund_amount := nullif(btrim(coalesce(p_payload ->> 'refundAmount', p_payload ->> 'refund_amount', '')), '')::numeric(12, 2);
  exception when others then
    return jsonb_build_object('found', false, 'error', 'invalid_refund_amount');
  end;

  v_raw := coalesce(p_payload ->> 'periodOrdinal', p_payload ->> 'period_ordinal');
  if v_raw is not null then
    if v_raw !~ '^[0-9]{1,3}$' then
      return jsonb_build_object('found', false, 'error', 'invalid_period_ordinal');
    end if;
    v_ord := v_raw::integer;
  end if;
  if v_type = 'paid_period' and (v_ord is null or v_ord < 1) then
    return jsonb_build_object('found', false, 'error', 'invalid_period_ordinal');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('csp_paid_event:' || v_event_id, 0));
  if exists (
    select 1 from public.csp_audit_events
    where action = 'paid_period_event_applied' and detail ->> 'event_id' = v_event_id
  ) then
    return jsonb_build_object('found', true, 'outcome', 'duplicate_event', 'idempotent', true);
  end if;

  select * into v_attr from public.csp_attributed_registrations where customer_org_id = v_org;
  if not found then
    return jsonb_build_object('found', false, 'error', 'no_attribution');
  end if;

  select * into v_prod from public.csp_sales_products where product_key = v_key;
  if not found then
    return jsonb_build_object('found', false, 'error', 'product_not_found');
  end if;

  select * into v_sale
  from public.csp_qualified_sales
  where partner_id = v_attr.partner_id and customer_org_id = v_org and product_id = v_prod.id
  for update;

  if v_type = 'paid_period' then
    if not found then
      if exists (
        select 1 from public.csp_qualified_sales
        where customer_org_id = v_org and product_id = v_prod.id
          and partner_id <> v_attr.partner_id
          and status not in ('rejected','reversed')
      ) then
        return jsonb_build_object('found', false, 'error', 'conflicting_claim');
      end if;
      insert into public.csp_qualified_sales (partner_id, customer_org_id, product_id, attributed_at)
      values (v_attr.partner_id, v_org, v_prod.id, v_attr.attributed_at)
      returning * into v_sale;
    end if;

    if v_sale.status in ('reversed','rejected') then
      v_outcome := 'sale_closed_no_commission';
    else
      -- Resolve terms + snapshot on first confirmation
      if v_sale.snapshot_amount is null then
        if v_variant_key is not null
           and to_regclass('public.csp_variant_commission_rate_versions') is not null then
          select * into v_vrule
          from public.csp_variant_commission_rate_versions r
          where r.product_id = v_prod.id
            and r.variant_key = v_variant_key
            and r.billing_interval = v_variant_interval
            and r.active is true
            and r.effective_from <= now()
          order by r.effective_from desc
          limit 1;

          if not found then
            return jsonb_build_object('found', false, 'error', 'no_commission_rate');
          end if;

          v_trigger := coalesce(v_vrule.earning_trigger, '');
          if v_trigger = '' then
            return jsonb_build_object('found', false, 'error', 'earning_trigger_required');
          end if;
          if v_trigger = 'none' then
            return jsonb_build_object('found', false, 'error', 'commission_disabled_by_terms');
          end if;

          if v_vrule.model = 'percent' then
            if v_net is null then
              return jsonb_build_object('found', false, 'error', 'missing_net_ex_vat_basis');
            end if;
            v_snap_amount := round(v_net * v_vrule.rate_pct / 100.0, 2);
            v_snap_model := 'percent';
            v_snap_rate_pct := v_vrule.rate_pct;
          else
            v_snap_amount := v_vrule.amount;
            v_snap_model := 'fixed';
            v_snap_rate_pct := null;
          end if;
          v_snap_currency := v_vrule.currency;
          v_recurring := (v_trigger = 'every_qualifying_payment');
          v_recurring_start := coalesce(v_vrule.recurring_start_period, 1);
          v_recurring_max := v_vrule.recurring_max_periods;

          update public.csp_qualified_sales
          set snapshot_amount = v_snap_amount,
              snapshot_currency = v_snap_currency,
              snapshot_rate_version_id = null,
              snapshot_variant_rate_version_id = v_vrule.id,
              snapshot_model = v_snap_model,
              snapshot_rate_pct = v_snap_rate_pct,
              snapshot_net_ex_vat = case when v_snap_model = 'percent' then v_net else null end,
              snapshot_variant_key = v_variant_key,
              snapshot_earning_trigger = v_trigger,
              snapshot_recurring = v_recurring,
              snapshot_recurring_start_period = case when v_recurring then v_recurring_start else null end,
              snapshot_recurring_max_periods = case when v_recurring then v_recurring_max else null end,
              first_confirmed_at = now()
          where id = v_sale.id
          returning * into v_sale;
        else
          select * into v_rate
          from public.csp_commission_rate_versions
          where product_id = v_prod.id and effective_from <= now()
          order by effective_from desc
          limit 1;
          if not found then
            return jsonb_build_object('found', false, 'error', 'no_commission_rate');
          end if;

          v_trigger := coalesce(v_rate.earning_trigger, '');
          if v_trigger = 'none' then
            return jsonb_build_object('found', false, 'error', 'commission_disabled_by_terms');
          end if;
          -- Deprecated legacy fallback when product-level trigger is unset
          if v_trigger = '' then
            if v_interval = 'monthly' then
              v_trigger := 'second_distinct_paid_period';
            else
              v_trigger := 'first_confirmed_payment';
            end if;
          end if;
          v_recurring := (v_trigger = 'every_qualifying_payment');
          v_recurring_start := coalesce(v_rate.recurring_start_period, 1);
          v_recurring_max := v_rate.recurring_max_periods;

          update public.csp_qualified_sales
          set snapshot_amount = v_rate.amount,
              snapshot_currency = v_rate.currency,
              snapshot_rate_version_id = v_rate.id,
              snapshot_model = 'fixed',
              snapshot_earning_trigger = v_trigger,
              snapshot_recurring = v_recurring,
              snapshot_recurring_start_period = case when v_recurring then v_recurring_start else null end,
              snapshot_recurring_max_periods = case when v_recurring then v_recurring_max else null end,
              first_confirmed_at = now()
          where id = v_sale.id
          returning * into v_sale;
        end if;
      end if;

      v_trigger := coalesce(v_sale.snapshot_earning_trigger, '');
      v_recurring := coalesce(v_sale.snapshot_recurring, false);
      v_earn_at := case
        when v_trigger = 'second_distinct_paid_period' then 2
        else 1
      end;

      v_new_count := greatest(v_sale.paid_periods_count, v_ord);
      v_prev_status := v_sale.status;

      v_recurring_start := coalesce(v_sale.snapshot_recurring_start_period, 1);
      v_recurring_max := v_sale.snapshot_recurring_max_periods;

      if v_recurring then
        update public.csp_qualified_sales
        set paid_periods_count = v_new_count
        where id = v_sale.id
        returning * into v_sale;

        v_period_end := case
          when v_recurring_max is null then null
          else v_recurring_start + v_recurring_max - 1
        end;

        if v_ord < v_recurring_start then
          v_outcome := 'awaiting_recurring_start';
        elsif v_period_end is not null and v_ord > v_period_end then
          v_outcome := 'recurring_duration_exhausted';
        else
          if v_sale.snapshot_model = 'percent' then
            if v_net is null then
              return jsonb_build_object('found', false, 'error', 'missing_net_ex_vat_basis');
            end if;
            v_period_amount := round(v_net * coalesce(v_sale.snapshot_rate_pct, 0) / 100.0, 2);
          else
            v_period_amount := v_sale.snapshot_amount;
          end if;

          v_ledger_key := 'csp:earned:' || v_sale.id::text || ':period:' || v_ord::text;
          insert into public.csp_commission_ledger
            (partner_id, qualified_sale_id, entry_type, amount, currency, idempotency_key)
          values
            (v_sale.partner_id, v_sale.id, 'earned', v_period_amount, v_sale.snapshot_currency, v_ledger_key)
          on conflict (idempotency_key) do nothing;

          if v_sale.status in ('registered_awaiting_second_payment','pending_possible') then
            update public.csp_qualified_sales
            set status = 'earned'
            where id = v_sale.id
            returning * into v_sale;
          end if;
          v_outcome := 'earned';
        end if;
      else
        -- One-time commission (trigger-controlled earn_at)
        if v_new_count >= v_earn_at
           and v_sale.status in ('registered_awaiting_second_payment','pending_possible') then
          update public.csp_qualified_sales
          set paid_periods_count = v_new_count, status = 'earned'
          where id = v_sale.id
          returning * into v_sale;

          insert into public.csp_commission_ledger
            (partner_id, qualified_sale_id, entry_type, amount, currency, idempotency_key)
          values
            (v_sale.partner_id, v_sale.id, 'earned', v_sale.snapshot_amount, v_sale.snapshot_currency,
             'csp:earned:' || v_sale.id::text)
          on conflict (idempotency_key) do nothing;
          v_outcome := 'earned';
        else
          update public.csp_qualified_sales
          set paid_periods_count = v_new_count
          where id = v_sale.id
          returning * into v_sale;
          v_outcome := case
            when v_sale.status in ('registered_awaiting_second_payment','pending_possible')
              then 'awaiting_second_payment'
            else 'renewal_no_commission'
          end;
        end if;
      end if;
    end if;

  else
    -- refund / chargeback
    if not found then
      v_outcome := 'no_qualified_sale';
    elsif v_sale.status in ('reversed','rejected') then
      v_outcome := 'already_reversed';
    else
      v_recurring := coalesce(v_sale.snapshot_recurring, false);
      v_earn_at := case
        when v_sale.snapshot_earning_trigger = 'second_distinct_paid_period' then 2
        else 1
      end;

      -- Partial refund: never auto-reverse earned commission
      if v_type = 'refund' and (
           v_full_reversal is false
           or (v_refund_amount is not null and v_sale.snapshot_amount is not null
               and v_refund_amount < v_sale.snapshot_amount
               and not v_recurring)
         ) then
        perform public._csp_audit(v_uid, v_kind, 'paid_period_event_applied',
          'csp_qualified_sales', v_sale.id,
          jsonb_build_object(
            'event_id', v_event_id, 'event_type', v_type,
            'outcome', 'partial_refund_review',
            'refund_amount', v_refund_amount,
            'full', false
          ));
        return jsonb_build_object(
          'found', true,
          'outcome', 'partial_refund_review',
          'sale_id', v_sale.id,
          'status', v_sale.status,
          'needs_review', true
        );
      end if;

      if v_recurring then
        -- Per-period reversal only — preserve other period earnings
        if v_ord is null then
          return jsonb_build_object(
            'found', true,
            'error', 'recurring_refund_period_required',
            'sale_id', v_sale.id,
            'status', v_sale.status
          );
        end if;

        -- Partial amount on a period → review, do not reverse sibling periods
        if v_type = 'refund' and v_full_reversal is false then
          perform public._csp_audit(v_uid, v_kind, 'paid_period_event_applied',
            'csp_qualified_sales', v_sale.id,
            jsonb_build_object(
              'event_id', v_event_id, 'event_type', v_type,
              'outcome', 'partial_refund_review',
              'period_ordinal', v_ord,
              'refund_amount', v_refund_amount,
              'full', false
            ));
          return jsonb_build_object(
            'found', true,
            'outcome', 'partial_refund_review',
            'sale_id', v_sale.id,
            'status', v_sale.status,
            'needs_review', true,
            'period_ordinal', v_ord
          );
        end if;

        select l.amount into v_rev_amount
        from public.csp_commission_ledger l
        where l.qualified_sale_id = v_sale.id
          and l.entry_type = 'earned'
          and l.idempotency_key = 'csp:earned:' || v_sale.id::text || ':period:' || v_ord::text
        limit 1;

        if v_rev_amount is null then
          v_outcome := 'no_period_earning_to_reverse';
        else
          insert into public.csp_commission_ledger
            (partner_id, qualified_sale_id, entry_type, amount, currency, idempotency_key)
          values
            (v_sale.partner_id, v_sale.id, 'reversal', -v_rev_amount, v_sale.snapshot_currency,
             'csp:reversal:' || v_sale.id::text || ':period:' || v_ord::text)
          on conflict (idempotency_key) do nothing;

          select coalesce(sum(amount), 0) into v_net_earned
          from public.csp_commission_ledger
          where qualified_sale_id = v_sale.id
            and entry_type in ('earned', 'reversal');

          v_prev_status := v_sale.status;
          v_clawback := v_prev_status in ('queued_for_payout','paid');
          v_review := v_prev_status in ('approved_for_payout','queued_for_payout','paid');

          if v_net_earned <= 0 then
            update public.csp_qualified_sales set status = 'reversed'
            where id = v_sale.id returning * into v_sale;
            v_outcome := 'reversed';
          else
            -- Unaffected historical / future period earnings remain
            v_outcome := 'period_reversed';
          end if;
        end if;
      elsif not v_recurring and v_ord is not null and v_ord > v_earn_at then
        v_outcome := 'renewal_period_no_reversal';
      else
        v_prev_status := v_sale.status;
        if v_sale.status in ('earned','approved_for_payout','queued_for_payout','paid')
           and v_sale.snapshot_amount is not null then
          insert into public.csp_commission_ledger
            (partner_id, qualified_sale_id, entry_type, amount, currency, idempotency_key)
          values
            (v_sale.partner_id, v_sale.id, 'reversal', -v_sale.snapshot_amount, v_sale.snapshot_currency,
             'csp:reversal:' || v_sale.id::text)
          on conflict (idempotency_key) do nothing;
        end if;
        v_clawback := v_prev_status in ('queued_for_payout','paid');
        v_review := v_prev_status in ('approved_for_payout','queued_for_payout','paid');
        update public.csp_qualified_sales set status = 'reversed' where id = v_sale.id returning * into v_sale;
        v_outcome := 'reversed';
      end if;
    end if;
  end if;

  perform public._csp_audit(v_uid, v_kind, 'paid_period_event_applied',
    'csp_qualified_sales', v_sale.id,
    jsonb_build_object(
      'event_id', v_event_id, 'event_type', v_type, 'period_ordinal', v_ord,
      'billing_interval', v_interval,
      'earning_trigger', v_sale.snapshot_earning_trigger,
      'recurring', v_sale.snapshot_recurring,
      'variant_key', v_sale.snapshot_variant_key,
      'snapshot_model', v_sale.snapshot_model,
      'snapshot_amount', v_sale.snapshot_amount,
      'outcome', v_outcome, 'product_key', v_key,
      'clawback_required', v_clawback, 'settlement_review_required', v_review));

  return jsonb_build_object(
    'found', true,
    'outcome', v_outcome,
    'sale_id', v_sale.id,
    'status', v_sale.status,
    'paid_periods_count', v_sale.paid_periods_count,
    'billing_interval', v_interval,
    'earning_trigger', v_sale.snapshot_earning_trigger,
    'recurring', v_sale.snapshot_recurring,
    'snapshot_amount', v_sale.snapshot_amount,
    'snapshot_currency', v_sale.snapshot_currency,
    'snapshot_model', v_sale.snapshot_model,
    'snapshot_rate_pct', v_sale.snapshot_rate_pct,
    'snapshot_net_ex_vat', v_sale.snapshot_net_ex_vat,
    'snapshot_variant_key', v_sale.snapshot_variant_key,
    'recurring_start_period', v_sale.snapshot_recurring_start_period,
    'recurring_max_periods', v_sale.snapshot_recurring_max_periods
  );
end;
$$;


revoke all on function public.csp_apply_paid_period_event(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.csp_apply_paid_period_event(jsonb) to authenticated, service_role;

commit;
