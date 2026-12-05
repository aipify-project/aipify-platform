-- CANDIDATE ONLY — do not apply without exact owner YES.
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V2
-- Corrects V1 (c938ce7c…): Integrity V2 eligibility (refund/chargeback block),
-- distinct orders vs invoices, program-wide availability + totals ≠ page slice.
-- REJECT V1 apply: 20261205013000_…_v1.sql
-- Auth: _sp_branding_assert_write_actor (STABLE read gate; owner/admin) — seller deny.
-- Depends: Integrity V2 LIVE (conversion_events, settlements, settlement_lines).

begin;

do $$
begin
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_conversion_events') is null then
    raise exception 'dependency_missing_sales_partner_merchant_conversion_events' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_settlements') is null then
    raise exception 'dependency_missing_sales_partner_merchant_settlements' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_settlement_lines') is null then
    raise exception 'dependency_missing_sales_partner_merchant_settlement_lines' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_program_memberships') is null then
    raise exception 'dependency_missing_sales_partner_program_memberships' using errcode = 'P0001';
  end if;
end $$;

create or replace function public.list_sales_partner_merchant_company_seller_results(
  p_program_key text default 'tenant_commercial',
  p_period_start timestamptz default null,
  p_period_end timestamptz default null,
  p_limit integer default 100,
  p_offset integer default 0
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
  v_limit integer;
  v_offset integer;
  v_total integer;
  v_payload jsonb;
  v_rows jsonb;
  v_totals jsonb;
  v_sellers_with_activity integer;
  v_availability text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'invalid_program_key',
      'definition', 'merchant_company_seller_results_v2',
      'availability', 'unavailable',
      'page_state', 'page_empty',
      'program_key', 'tenant_commercial',
      'money_transfer', false,
      'not_personal_seller_overview', true,
      'rows', '[]'::jsonb,
      'program_totals', '{}'::jsonb
    );
  end if;

  v_org := public._sp_branding_resolve_organization();
  -- STABLE auth gate (owner/admin). Raises; does not write.
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));
  v_offset := greatest(0, coalesce(p_offset, 0));

  select count(*)::integer into v_total
  from public.sales_partner_program_memberships m
  where m.program_id = v_program
    and m.role = 'seller';

  with payable as (
    select e.*
    from public.sales_partner_merchant_conversion_events e
    where e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.seller_membership_id is not null
      and e.event_kind in ('order_paid', 'subscription_invoice_paid')
      and (p_period_start is null or e.occurred_at >= p_period_start)
      and (p_period_end is null or e.occurred_at <= p_period_end)
      and not exists (
        -- Integrity V2: same provider_order_id blocks (order-scoped, not seller-scoped).
        select 1
        from public.sales_partner_merchant_conversion_events adj
        where adj.owner_tenant_id = v_org
          and adj.program_id = v_program
          and adj.provider_order_id = e.provider_order_id
          and adj.id is distinct from e.id
          and adj.event_kind in (
            'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
          )
          and adj.occurred_at >= e.occurred_at
      )
  ),
  sellers_all as (
    select
      m.id as membership_id,
      m.seller_user_id,
      m.status as membership_status,
      null::text as display_name
    from public.sales_partner_program_memberships m
    where m.program_id = v_program
      and m.role = 'seller'
  ),
  sellers_page as (
    select *
    from sellers_all
    order by membership_id
    limit v_limit
    offset v_offset
  ),
  per_seller as (
    select
      s.membership_id,
      s.seller_user_id,
      s.membership_status,
      s.display_name,
      (
        select count(distinct p.provider_order_id)::integer
        from payable p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'order_paid'
      ) as verified_orders_count,
      (
        select count(distinct p.provider_order_id)::integer
        from payable p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'subscription_invoice_paid'
      ) as verified_invoices_count,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(p.net_eligible_minor)::bigint as total
          from payable p
          where p.seller_membership_id = s.membership_id
          group by p.currency
        ) x
      ), '{}'::jsonb) as net_eligible_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.seller_membership_id = s.membership_id
            and p.status in ('registered', 'pending_qualification', 'awaiting_qualification')
          group by p.currency
        ) x
      ), '{}'::jsonb) as commission_pending_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.seller_membership_id = s.membership_id
            and p.status = 'earned'
          group by p.currency
        ) x
      ), '{}'::jsonb) as commission_earned_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.seller_membership_id = s.membership_id
            and p.status = 'earned'
            and coalesce(p.commission_minor, 0) > 0
            and not exists (
              select 1
              from public.sales_partner_merchant_settlement_lines l
              where l.conversion_event_id = p.id
                and l.line_status in ('reserved', 'paid_locked')
            )
          group by p.currency
        ) x
      ), '{}'::jsonb) as commission_eligible_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select st.currency, sum(st.amount_minor)::bigint as total
          from public.sales_partner_merchant_settlements st
          where st.owner_tenant_id = v_org
            and st.program_id = v_program
            and st.seller_membership_id = s.membership_id
            and st.status in ('paid', 'confirmed')
            and (p_period_start is null or coalesce(st.confirmed_at, st.created_at) >= p_period_start)
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) <= p_period_end)
          group by st.currency
        ) x
      ), '{}'::jsonb) as commission_settled_minor_by_currency,
      (
        select count(*)::integer
        from public.sales_partner_merchant_conversion_events adj
        where adj.owner_tenant_id = v_org
          and adj.program_id = v_program
          and adj.seller_membership_id = s.membership_id
          and adj.event_kind in (
            'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
          )
          and (p_period_start is null or adj.occurred_at >= p_period_start)
          and (p_period_end is null or adj.occurred_at <= p_period_end)
      ) as refund_chargeback_count,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select adj.currency, sum(abs(adj.net_eligible_minor))::bigint as total
          from public.sales_partner_merchant_conversion_events adj
          where adj.owner_tenant_id = v_org
            and adj.program_id = v_program
            and adj.seller_membership_id = s.membership_id
            and adj.event_kind in (
              'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
            )
            and (p_period_start is null or adj.occurred_at >= p_period_start)
            and (p_period_end is null or adj.occurred_at <= p_period_end)
          group by adj.currency
        ) x
      ), '{}'::jsonb) as refund_chargeback_minor_by_currency,
      greatest(
        (select max(p.occurred_at) from payable p where p.seller_membership_id = s.membership_id),
        (
          select max(coalesce(st.confirmed_at, st.created_at))
          from public.sales_partner_merchant_settlements st
          where st.owner_tenant_id = v_org
            and st.program_id = v_program
            and st.seller_membership_id = s.membership_id
            and (p_period_start is null or coalesce(st.confirmed_at, st.created_at) >= p_period_start)
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) <= p_period_end)
        )
      ) as source_updated_at
    from sellers_all s
  )
  select jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'seller_membership_id', ps.membership_id,
        'seller_user_id', ps.seller_user_id,
        'display_name', ps.display_name,
        'active_status', case
          when ps.membership_status = 'active' then 'active'
          when ps.membership_status = 'invited' then 'invited'
          when ps.membership_status = 'suspended' then 'suspended'
          when ps.membership_status in ('inactive', 'removed', 'declined') then 'inactive'
          else 'other'
        end,
        'verified_orders_count', coalesce(ps.verified_orders_count, 0),
        'verified_invoices_count', coalesce(ps.verified_invoices_count, 0),
        'verified_sales_count', coalesce(ps.verified_orders_count, 0) + coalesce(ps.verified_invoices_count, 0),
        'net_eligible_minor_by_currency', coalesce(ps.net_eligible_minor_by_currency, '{}'::jsonb),
        'commission_pending_minor_by_currency', coalesce(ps.commission_pending_minor_by_currency, '{}'::jsonb),
        'commission_earned_minor_by_currency', coalesce(ps.commission_earned_minor_by_currency, '{}'::jsonb),
        'commission_eligible_minor_by_currency', coalesce(ps.commission_eligible_minor_by_currency, '{}'::jsonb),
        'commission_settled_minor_by_currency', coalesce(ps.commission_settled_minor_by_currency, '{}'::jsonb),
        'refund_chargeback_count', coalesce(ps.refund_chargeback_count, 0),
        'refund_chargeback_minor_by_currency', coalesce(ps.refund_chargeback_minor_by_currency, '{}'::jsonb),
        'source_updated_at', ps.source_updated_at
      ) order by ps.membership_id)
      from per_seller ps
      join sellers_page sp on sp.membership_id = ps.membership_id
    ), '[]'::jsonb),
    'sellers_with_activity', (
      select count(*)::integer
      from per_seller ps
      where coalesce(ps.verified_orders_count, 0) > 0
         or coalesce(ps.verified_invoices_count, 0) > 0
         or coalesce(ps.refund_chargeback_count, 0) > 0
         or ps.commission_settled_minor_by_currency <> '{}'::jsonb
         or ps.commission_pending_minor_by_currency <> '{}'::jsonb
         or ps.commission_earned_minor_by_currency <> '{}'::jsonb
    ),
    'program_totals', jsonb_build_object(
      'total_sellers', v_total,
      'verified_orders_count', coalesce((select sum(ps.verified_orders_count) from per_seller ps), 0),
      'verified_invoices_count', coalesce((select sum(ps.verified_invoices_count) from per_seller ps), 0),
      'verified_sales_count', coalesce((
        select sum(ps.verified_orders_count + ps.verified_invoices_count) from per_seller ps
      ), 0),
      'net_eligible_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(p.net_eligible_minor)::bigint as total
          from payable p
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_pending_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.status in ('registered', 'pending_qualification', 'awaiting_qualification')
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_earned_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.status = 'earned'
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_eligible_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from payable p
          where p.status = 'earned'
            and coalesce(p.commission_minor, 0) > 0
            and not exists (
              select 1
              from public.sales_partner_merchant_settlement_lines l
              where l.conversion_event_id = p.id
                and l.line_status in ('reserved', 'paid_locked')
            )
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_settled_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select st.currency, sum(st.amount_minor)::bigint as total
          from public.sales_partner_merchant_settlements st
          where st.owner_tenant_id = v_org
            and st.program_id = v_program
            and st.status in ('paid', 'confirmed')
            and (p_period_start is null or coalesce(st.confirmed_at, st.created_at) >= p_period_start)
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) <= p_period_end)
          group by st.currency
        ) x
      ), '{}'::jsonb),
      'refund_chargeback_count', coalesce((select sum(ps.refund_chargeback_count) from per_seller ps), 0),
      'refund_chargeback_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select adj.currency, sum(abs(adj.net_eligible_minor))::bigint as total
          from public.sales_partner_merchant_conversion_events adj
          where adj.owner_tenant_id = v_org
            and adj.program_id = v_program
            and adj.event_kind in (
              'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
            )
            and (p_period_start is null or adj.occurred_at >= p_period_start)
            and (p_period_end is null or adj.occurred_at <= p_period_end)
          group by adj.currency
        ) x
      ), '{}'::jsonb),
      'source_freshness_at', (select max(ps.source_updated_at) from per_seller ps)
    )
  )
  into v_payload
  from (select 1) _

  ;

  v_rows := coalesce(v_payload->'rows', '[]'::jsonb);
  v_sellers_with_activity := coalesce((v_payload->>'sellers_with_activity')::integer, 0);
  v_totals := coalesce(v_payload->'program_totals', '{}'::jsonb)
    || jsonb_build_object('sellers_with_activity', v_sellers_with_activity);

  v_availability := case
    when v_total = 0 then 'empty_verified'
    when v_sellers_with_activity = 0 then 'empty_verified'
    else 'populated'
  end;

  return jsonb_build_object(
    'ok', true,
    'definition', 'merchant_company_seller_results_v2',
    'availability', v_availability,
    'page_state', case when v_rows = '[]'::jsonb then 'page_empty' else 'has_rows' end,
    'program_id', v_program,
    'program_key', 'tenant_commercial',
    'period', jsonb_build_object('start_iso', p_period_start, 'end_iso', p_period_end),
    'pagination', jsonb_build_object(
      'limit', v_limit,
      'offset', v_offset,
      'total_sellers', v_total
    ),
    'program_totals', v_totals,
    'rows', v_rows,
    'generated_at', now(),
    'money_transfer', false,
    'not_personal_seller_overview', true
  );
end;
$function$;

revoke all on function public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer)
  from public, anon;
grant execute on function public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer)
  to authenticated;
grant execute on function public.list_sales_partner_merchant_company_seller_results(text, timestamptz, timestamptz, integer, integer)
  to service_role;

commit;
