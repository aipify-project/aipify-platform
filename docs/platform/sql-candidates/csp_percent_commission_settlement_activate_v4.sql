-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_CSP_PERCENT_COMMISSION_SETTLEMENT_ACTIVATE_V4
-- Environment: Staging Core first — auedugihkduoaikfusqe
-- Forbidden without separate Production YES: qbcqoixhrvhnuwphefvw
--
-- Activates percent (and variant fixed) commission settlement in
-- csp_apply_paid_period_event. Preserves existing product-level fixed
-- snapshot path used by the 18/18 V3 harness.
--
-- Basis: net_ex_vat_after_discount (PERCENT_COMMISSION_ACTIVE_BASIS).
-- Qualification unchanged: monthly earn_at=2 · annual/one_time earn_at=1.
-- Renewals: no new commission. Historical fixed snapshots immutable.
-- Zero real customer payments/payouts.

begin;

-- Additive snapshot columns for variant / percent binding.
alter table public.csp_qualified_sales
  add column if not exists snapshot_model text;

alter table public.csp_qualified_sales
  add column if not exists snapshot_variant_rate_version_id uuid;

alter table public.csp_qualified_sales
  add column if not exists snapshot_rate_pct numeric(8, 4);

alter table public.csp_qualified_sales
  add column if not exists snapshot_net_ex_vat numeric(12, 2);

alter table public.csp_qualified_sales
  add column if not exists snapshot_variant_key text;

do $fk$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'csp_qualified_sales_snapshot_variant_rate_fk'
  ) then
    alter table public.csp_qualified_sales
      add constraint csp_qualified_sales_snapshot_variant_rate_fk
      foreign key (snapshot_variant_rate_version_id)
      references public.csp_variant_commission_rate_versions (id)
      on delete restrict;
  end if;
end;
$fk$;

do $chk$
begin
  -- Replace product-only snapshot check with product OR variant binding.
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.csp_qualified_sales'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%snapshot_rate_version_id%'
      and conname <> 'csp_qualified_sales_snapshot_model_chk'
      and conname <> 'csp_qualified_sales_snapshot_binding_chk'
  ) then
    execute (
      select 'alter table public.csp_qualified_sales drop constraint ' || quote_ident(conname)
      from pg_constraint
      where conrelid = 'public.csp_qualified_sales'::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) ilike '%snapshot_rate_version_id is not null%'
      limit 1
    );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'csp_qualified_sales_snapshot_binding_chk'
  ) then
    alter table public.csp_qualified_sales
      add constraint csp_qualified_sales_snapshot_binding_chk
      check (
        (
          snapshot_amount is null
          and snapshot_currency is null
          and snapshot_rate_version_id is null
          and snapshot_variant_rate_version_id is null
        )
        or (
          snapshot_amount is not null
          and snapshot_currency is not null
          and (
            snapshot_rate_version_id is not null
            or snapshot_variant_rate_version_id is not null
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'csp_qualified_sales_snapshot_model_chk'
  ) then
    alter table public.csp_qualified_sales
      add constraint csp_qualified_sales_snapshot_model_chk
      check (
        snapshot_model is null
        or snapshot_model in ('fixed', 'percent')
      );
  end if;
end;
$chk$;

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
    or new.first_confirmed_at is distinct from old.first_confirmed_at
  ) then
    raise exception 'csp_snapshot_immutable: commission snapshot cannot change after first confirmed sale'
      using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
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
  v_earn_at integer := 2;
  v_variant_key text;
  v_variant_interval text;
  v_net numeric(12, 2);
  v_attr public.csp_attributed_registrations%rowtype;
  v_prod public.csp_sales_products%rowtype;
  v_sale public.csp_qualified_sales%rowtype;
  v_rate public.csp_commission_rate_versions%rowtype;
  v_vrule public.csp_variant_commission_rate_versions%rowtype;
  v_snap_amount numeric(12, 2);
  v_snap_currency text;
  v_snap_model text;
  v_snap_rate_pct numeric(8, 4);
  v_new_count integer;
  v_outcome text;
  v_prev_status text;
  v_clawback boolean := false;
  v_review boolean := false;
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
    v_earn_at := 1;
    v_interval := 'annual';
    v_variant_interval := 'year';
  elsif v_interval in ('one_time', 'onetime', 'once') then
    v_earn_at := 1;
    v_interval := 'one_time';
    v_variant_interval := 'one_time';
  else
    v_earn_at := 2;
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
      if v_sale.snapshot_amount is null then
        if v_variant_key is not null
           and to_regclass('public.csp_variant_commission_rate_versions') is not null then
          select *
          into v_vrule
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

          if v_vrule.model = 'percent' then
            if v_net is null then
              return jsonb_build_object('found', false, 'error', 'missing_net_ex_vat_basis');
            end if;
            if v_vrule.rate_pct is null
               or v_vrule.percent_basis is distinct from 'net_ex_vat_after_discount' then
              return jsonb_build_object('found', false, 'error', 'invalid_percent_commission_rule');
            end if;
            -- Round half-up to 2 decimal major units (currency).
            v_snap_amount := round(v_net * v_vrule.rate_pct / 100.0, 2);
            v_snap_model := 'percent';
            v_snap_rate_pct := v_vrule.rate_pct;
          else
            if v_vrule.amount is null then
              return jsonb_build_object('found', false, 'error', 'no_commission_rate');
            end if;
            v_snap_amount := v_vrule.amount;
            v_snap_model := 'fixed';
            v_snap_rate_pct := null;
          end if;
          v_snap_currency := v_vrule.currency;

          update public.csp_qualified_sales
          set snapshot_amount = v_snap_amount,
              snapshot_currency = v_snap_currency,
              snapshot_rate_version_id = null,
              snapshot_variant_rate_version_id = v_vrule.id,
              snapshot_model = v_snap_model,
              snapshot_rate_pct = v_snap_rate_pct,
              snapshot_net_ex_vat = case when v_snap_model = 'percent' then v_net else null end,
              snapshot_variant_key = v_variant_key,
              first_confirmed_at = now()
          where id = v_sale.id
          returning * into v_sale;
        else
          -- Legacy product-level fixed path (preserves V3 18/18).
          select * into v_rate
          from public.csp_commission_rate_versions
          where product_id = v_prod.id and effective_from <= now()
          order by effective_from desc
          limit 1;
          if not found then
            return jsonb_build_object('found', false, 'error', 'no_commission_rate');
          end if;
          update public.csp_qualified_sales
          set snapshot_amount = v_rate.amount,
              snapshot_currency = v_rate.currency,
              snapshot_rate_version_id = v_rate.id,
              snapshot_model = 'fixed',
              first_confirmed_at = now()
          where id = v_sale.id
          returning * into v_sale;
        end if;
      end if;

      v_new_count := greatest(v_sale.paid_periods_count, v_ord);
      v_prev_status := v_sale.status;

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

  else
    if not found then
      v_outcome := 'no_qualified_sale';
    elsif v_ord is not null and v_ord > v_earn_at then
      v_outcome := 'renewal_period_no_reversal';
    elsif v_sale.status in ('reversed','rejected') then
      v_outcome := 'already_reversed';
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

  perform public._csp_audit(v_uid, v_kind, 'paid_period_event_applied',
    'csp_qualified_sales', v_sale.id,
    jsonb_build_object(
      'event_id', v_event_id, 'event_type', v_type, 'period_ordinal', v_ord,
      'billing_interval', v_interval, 'earn_at', v_earn_at,
      'variant_key', v_variant_key,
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
    'snapshot_amount', v_sale.snapshot_amount,
    'snapshot_currency', v_sale.snapshot_currency,
    'snapshot_model', v_sale.snapshot_model,
    'snapshot_rate_pct', v_sale.snapshot_rate_pct,
    'snapshot_net_ex_vat', v_sale.snapshot_net_ex_vat,
    'snapshot_variant_key', v_sale.snapshot_variant_key
  );
end;
$$;

revoke all on function public.csp_apply_paid_period_event(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.csp_apply_paid_period_event(jsonb) to authenticated, service_role;

-- Mark effective helper as settlement-activated for honesty.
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
  v_admin boolean;
begin
  v_admin := coalesce(public.is_platform_admin(), false);
  if not v_admin then
    raise exception 'forbidden';
  end if;

  if p_product_id is null or btrim(coalesce(p_variant_key, '')) = '' then
    raise exception 'product_and_variant_required';
  end if;
  if p_billing_interval not in ('month', 'year', 'one_time') then
    raise exception 'invalid_billing_interval';
  end if;

  select *
  into v_row
  from public.csp_variant_commission_rate_versions r
  where r.product_id = p_product_id
    and r.variant_key = btrim(p_variant_key)
    and r.billing_interval = p_billing_interval
    and r.effective_from <= v_at
  order by r.effective_from desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'found', false,
      'product_id', p_product_id,
      'variant_key', btrim(p_variant_key),
      'billing_interval', p_billing_interval,
      'at', v_at,
      'settlement_activated', true
    );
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
    'active', v_row.active,
    'effective_from', v_row.effective_from,
    'vat_label', 'exclusive',
    'at', v_at,
    'settlement_activated', true
  );
end;
$$;

commit;
