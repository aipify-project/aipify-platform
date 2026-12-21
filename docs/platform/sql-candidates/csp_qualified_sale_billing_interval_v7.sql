-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact file.
-- Accidental execution stops before any schema change.

do $$
begin
  raise exception 'APPLY_BLOCKED csp_qualified_sale_billing_interval_v7';
end $$;

-- Scope
-- 1. Persist billing_interval on each qualified sale.
-- 2. Earn annual and one-time sales on the first confirmed paid period.
-- 3. Keep monthly qualification on the published monthly path (second period unless a later product-term writer replaces it).
-- 4. Return billing_interval from csp_list_qualified_sales.
-- Does not change prices, Stripe bindings, checkout flags, or existing earned ledger rows.

alter table public.csp_qualified_sales
  add column if not exists billing_interval text;

alter table public.csp_qualified_sales
  drop constraint if exists csp_qualified_sales_billing_interval_check;

alter table public.csp_qualified_sales
  add constraint csp_qualified_sales_billing_interval_check
  check (
    billing_interval is null
    or billing_interval in ('monthly', 'annual', 'one_time')
  );

create or replace function public.csp_apply_paid_period_event(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  v_attr public.csp_attributed_registrations%rowtype;
  v_prod public.csp_sales_products%rowtype;
  v_sale public.csp_qualified_sales%rowtype;
  v_rate public.csp_commission_rate_versions%rowtype;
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

  v_interval := lower(btrim(coalesce(p_payload ->> 'billingInterval', p_payload ->> 'billing_interval', 'monthly')));
  if v_interval in ('annual', 'year', 'yearly') then
    v_earn_at := 1;
    v_interval := 'annual';
  elsif v_interval in ('one_time', 'onetime', 'once') then
    v_earn_at := 1;
    v_interval := 'one_time';
  else
    v_earn_at := 2;
    v_interval := 'monthly';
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
      insert into public.csp_qualified_sales (partner_id, customer_org_id, product_id, attributed_at, billing_interval)
      values (v_attr.partner_id, v_org, v_prod.id, v_attr.attributed_at, v_interval)
      returning * into v_sale;
    elsif v_sale.billing_interval is null then
      update public.csp_qualified_sales
      set billing_interval = v_interval
      where id = v_sale.id
      returning * into v_sale;
    end if;

    if v_sale.status in ('reversed','rejected') then
      v_outcome := 'sale_closed_no_commission';
    else
      if v_sale.snapshot_amount is null then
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
            first_confirmed_at = now(),
            billing_interval = coalesce(billing_interval, v_interval)
        where id = v_sale.id
        returning * into v_sale;
      end if;

      v_new_count := greatest(v_sale.paid_periods_count, v_ord);
      v_prev_status := v_sale.status;

      if v_new_count >= v_earn_at
         and v_sale.status in ('registered_awaiting_second_payment','pending_possible') then
        update public.csp_qualified_sales
        set paid_periods_count = v_new_count,
            status = 'earned',
            billing_interval = coalesce(billing_interval, v_interval)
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
        set paid_periods_count = v_new_count,
            billing_interval = coalesce(billing_interval, v_interval)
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
      'outcome', v_outcome, 'product_key', v_key,
      'clawback_required', v_clawback, 'settlement_review_required', v_review));

  return jsonb_build_object(
    'found', true,
    'outcome', v_outcome,
    'sale_id', v_sale.id,
    'status', v_sale.status,
    'paid_periods_count', v_sale.paid_periods_count,
    'billing_interval', coalesce(v_sale.billing_interval, v_interval)
  );
end;
$function$;

create or replace function public.csp_list_qualified_sales()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_partner uuid;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;

  v_admin := coalesce(public.is_platform_admin(), false);

  if v_admin then
    return jsonb_build_object('found', true, 'scope', 'platform', 'sales', coalesce((
      select jsonb_agg(x.j order by x.created_at desc)
      from (
        select q.created_at, jsonb_build_object(
          'id', q.id,
          'partner_id', q.partner_id,
          'customer_org_id', q.customer_org_id,
          'product_key', p.product_key,
          'status', q.status,
          'paid_periods_count', q.paid_periods_count,
          'snapshot_amount', q.snapshot_amount,
          'snapshot_currency', q.snapshot_currency,
          'billing_interval', q.billing_interval,
          'attributed_at', q.attributed_at,
          'first_confirmed_at', q.first_confirmed_at,
          'created_at', q.created_at
        ) as j
        from public.csp_qualified_sales q
        join public.csp_sales_products p on p.id = q.product_id
        order by q.created_at desc
        limit 500
      ) x
    ), '[]'::jsonb));
  end if;

  select id into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if v_partner is null then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;

  return jsonb_build_object('found', true, 'scope', 'partner', 'sales', coalesce((
    select jsonb_agg(x.j order by x.created_at desc)
    from (
      select q.created_at, jsonb_build_object(
        'id', q.id,
        'product_key', p.product_key,
        'status', q.status,
        'paid_periods_count', q.paid_periods_count,
        'snapshot_amount', q.snapshot_amount,
        'snapshot_currency', q.snapshot_currency,
        'billing_interval', q.billing_interval,
        'attributed_at', q.attributed_at,
        'first_confirmed_at', q.first_confirmed_at,
        'created_at', q.created_at
      ) as j
      from public.csp_qualified_sales q
      join public.csp_sales_products p on p.id = q.product_id
      where q.partner_id = v_partner
      order by q.created_at desc
      limit 500
    ) x
  ), '[]'::jsonb));
end;
$function$;
