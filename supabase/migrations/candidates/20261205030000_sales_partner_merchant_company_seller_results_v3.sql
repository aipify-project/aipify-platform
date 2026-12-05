-- CANDIDATE ONLY — do not apply without exact owner YES.
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V3
-- V1 (c938ce7c…) and V2 (f5293d67…) HOLD — do not apply.
-- V3: historical confirmed sales ≠ current eligible; adjustments separate;
-- economic key = lower(provider)||'::'||provider_order_id; half-open period [start,end);
-- Integrity V2/hotfix eligibility parity inlined (helper is VOLATILE FOR UPDATE — not callable from STABLE).
-- Auth: _sp_branding_assert_write_actor STABLE owner/admin — seller/anon deny.
-- display_name always null (Agent 2 directory enrichment).
-- Rollback snapshots prior body when present — see v3 rollback script.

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
      'definition', 'merchant_company_seller_results_v3',
      'availability', 'unavailable',
      'page_state', 'page_empty',
      'period_bound', 'half_open_start_inclusive_end_exclusive',
      'program_key', 'tenant_commercial',
      'seller_label_source', 'null_core_agent2_directory_enrichment',
      'money_transfer', false,
      'not_personal_seller_overview', true,
      'rows', '[]'::jsonb,
      'program_totals', '{}'::jsonb
    );
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));
  v_offset := greatest(0, coalesce(p_offset, 0));

  with period_payables as (
    select e.*
    from public.sales_partner_merchant_conversion_events e
    where e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.seller_membership_id is not null
      and e.event_kind in ('order_paid', 'subscription_invoice_paid')
      and (p_period_start is null or e.occurred_at >= p_period_start)
      and (p_period_end is null or e.occurred_at < p_period_end)
  ),
  eligible_payables as (
    select p.*
    from period_payables p
    where not exists (
      select 1
      from public.sales_partner_merchant_conversion_events adj
      where adj.owner_tenant_id = v_org
        and adj.program_id = v_program
        and adj.provider_order_id = p.provider_order_id
        and adj.id is distinct from p.id
        and adj.event_kind in (
          'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
        )
        and adj.occurred_at >= p.occurred_at
    )
  ),
  membership_sellers as (
    select
      m.id as membership_id,
      m.seller_user_id,
      m.status as membership_status,
      false as orphan_membership
    from public.sales_partner_program_memberships m
    where m.program_id = v_program
      and m.role = 'seller'
  ),
  orphan_sellers as (
    select distinct
      e.seller_membership_id as membership_id,
      null::uuid as seller_user_id,
      'other'::text as membership_status,
      true as orphan_membership
    from public.sales_partner_merchant_conversion_events e
    where e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.seller_membership_id is not null
      and (p_period_start is null or e.occurred_at >= p_period_start)
      and (p_period_end is null or e.occurred_at < p_period_end)
      and not exists (
        select 1 from membership_sellers ms
        where ms.membership_id = e.seller_membership_id
      )
  ),
  sellers_all as (
    select * from membership_sellers
    union all
    select * from orphan_sellers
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
      s.orphan_membership,
      (
        select count(distinct lower(p.provider) || '::' || p.provider_order_id)::integer
        from period_payables p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'order_paid'
      ) as confirmed_orders_count,
      (
        select count(distinct lower(p.provider) || '::' || p.provider_order_id)::integer
        from period_payables p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'subscription_invoice_paid'
      ) as confirmed_invoices_count,
      (
        select count(distinct lower(p.provider) || '::' || p.provider_order_id)::integer
        from eligible_payables p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'order_paid'
      ) as eligible_orders_count,
      (
        select count(distinct lower(p.provider) || '::' || p.provider_order_id)::integer
        from eligible_payables p
        where p.seller_membership_id = s.membership_id
          and p.event_kind = 'subscription_invoice_paid'
      ) as eligible_invoices_count,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(p.net_eligible_minor)::bigint as total
          from eligible_payables p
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
      ), '{}'::jsonb) as net_eligible_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
          where p.seller_membership_id = s.membership_id
            and p.status in ('registered', 'pending_qualification', 'awaiting_qualification')
          group by p.currency
        ) x
      ), '{}'::jsonb) as commission_pending_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
          where p.seller_membership_id = s.membership_id
            and p.status = 'earned'
          group by p.currency
        ) x
      ), '{}'::jsonb) as commission_earned_minor_by_currency,
      coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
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
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) < p_period_end)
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
          and (p_period_end is null or adj.occurred_at < p_period_end)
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
            and (p_period_end is null or adj.occurred_at < p_period_end)
          group by adj.currency
        ) x
      ), '{}'::jsonb) as refund_chargeback_minor_by_currency,
      greatest(
        (
          select max(e.occurred_at)
          from public.sales_partner_merchant_conversion_events e
          where e.owner_tenant_id = v_org
            and e.program_id = v_program
            and e.seller_membership_id = s.membership_id
            and (p_period_start is null or e.occurred_at >= p_period_start)
            and (p_period_end is null or e.occurred_at < p_period_end)
        ),
        (
          select max(coalesce(st.confirmed_at, st.created_at))
          from public.sales_partner_merchant_settlements st
          where st.owner_tenant_id = v_org
            and st.program_id = v_program
            and st.seller_membership_id = s.membership_id
            and (p_period_start is null or coalesce(st.confirmed_at, st.created_at) >= p_period_start)
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) < p_period_end)
        )
      ) as source_occurred_at
    from sellers_all s
  )
  select jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'seller_membership_id', ps.membership_id,
        'seller_user_id', ps.seller_user_id,
        'display_name', null,
        'orphan_membership', ps.orphan_membership,
        'active_status', case
          when ps.membership_status = 'active' then 'active'
          when ps.membership_status = 'invited' then 'invited'
          when ps.membership_status = 'suspended' then 'suspended'
          when ps.membership_status in ('inactive', 'removed', 'declined') then 'inactive'
          else 'other'
        end,
        'confirmed_orders_count', coalesce(ps.confirmed_orders_count, 0),
        'confirmed_invoices_count', coalesce(ps.confirmed_invoices_count, 0),
        'confirmed_sales_count', coalesce(ps.confirmed_orders_count, 0) + coalesce(ps.confirmed_invoices_count, 0),
        'eligible_orders_count', coalesce(ps.eligible_orders_count, 0),
        'eligible_invoices_count', coalesce(ps.eligible_invoices_count, 0),
        'eligible_sales_count', coalesce(ps.eligible_orders_count, 0) + coalesce(ps.eligible_invoices_count, 0),
        'verified_orders_count', coalesce(ps.confirmed_orders_count, 0),
        'verified_invoices_count', coalesce(ps.confirmed_invoices_count, 0),
        'verified_sales_count', coalesce(ps.confirmed_orders_count, 0) + coalesce(ps.confirmed_invoices_count, 0),
        'net_eligible_minor_by_currency', coalesce(ps.net_eligible_minor_by_currency, '{}'::jsonb),
        'commission_pending_minor_by_currency', coalesce(ps.commission_pending_minor_by_currency, '{}'::jsonb),
        'commission_earned_minor_by_currency', coalesce(ps.commission_earned_minor_by_currency, '{}'::jsonb),
        'commission_eligible_minor_by_currency', coalesce(ps.commission_eligible_minor_by_currency, '{}'::jsonb),
        'commission_settled_minor_by_currency', coalesce(ps.commission_settled_minor_by_currency, '{}'::jsonb),
        'refund_chargeback_count', coalesce(ps.refund_chargeback_count, 0),
        'refund_chargeback_minor_by_currency', coalesce(ps.refund_chargeback_minor_by_currency, '{}'::jsonb),
        'source_occurred_at', ps.source_occurred_at,
        'source_updated_at', ps.source_occurred_at
      ) order by ps.membership_id)
      from per_seller ps
      join sellers_page sp on sp.membership_id = ps.membership_id
    ), '[]'::jsonb),
    'sellers_with_activity', (
      select count(*)::integer
      from per_seller ps
      where coalesce(ps.confirmed_orders_count, 0) > 0
         or coalesce(ps.confirmed_invoices_count, 0) > 0
         or coalesce(ps.refund_chargeback_count, 0) > 0
         or ps.commission_settled_minor_by_currency <> '{}'::jsonb
         or ps.commission_pending_minor_by_currency <> '{}'::jsonb
         or ps.commission_earned_minor_by_currency <> '{}'::jsonb
    ),
    'seller_total', (select count(*)::integer from sellers_all),
    'orphan_membership_count', (
      select count(*)::integer from sellers_all where orphan_membership
    ),
    'program_totals', jsonb_build_object(
      'confirmed_orders_count', coalesce((select sum(ps.confirmed_orders_count) from per_seller ps), 0),
      'confirmed_invoices_count', coalesce((select sum(ps.confirmed_invoices_count) from per_seller ps), 0),
      'confirmed_sales_count', coalesce((
        select sum(ps.confirmed_orders_count + ps.confirmed_invoices_count) from per_seller ps
      ), 0),
      'eligible_orders_count', coalesce((select sum(ps.eligible_orders_count) from per_seller ps), 0),
      'eligible_invoices_count', coalesce((select sum(ps.eligible_invoices_count) from per_seller ps), 0),
      'eligible_sales_count', coalesce((
        select sum(ps.eligible_orders_count + ps.eligible_invoices_count) from per_seller ps
      ), 0),
      'verified_orders_count', coalesce((select sum(ps.confirmed_orders_count) from per_seller ps), 0),
      'verified_invoices_count', coalesce((select sum(ps.confirmed_invoices_count) from per_seller ps), 0),
      'verified_sales_count', coalesce((
        select sum(ps.confirmed_orders_count + ps.confirmed_invoices_count) from per_seller ps
      ), 0),
      'net_eligible_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(p.net_eligible_minor)::bigint as total
          from eligible_payables p
          where p.status = 'earned'
            and coalesce(p.commission_minor, 0) > 0
            and not exists (
              select 1 from public.sales_partner_merchant_settlement_lines l
              where l.conversion_event_id = p.id
                and l.line_status in ('reserved', 'paid_locked')
            )
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_pending_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
          where p.status in ('registered', 'pending_qualification', 'awaiting_qualification')
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_earned_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
          where p.status = 'earned'
          group by p.currency
        ) x
      ), '{}'::jsonb),
      'commission_eligible_minor_by_currency', coalesce((
        select jsonb_object_agg(x.currency, x.total)
        from (
          select p.currency, sum(coalesce(p.commission_minor, 0))::bigint as total
          from eligible_payables p
          where p.status = 'earned'
            and coalesce(p.commission_minor, 0) > 0
            and not exists (
              select 1 from public.sales_partner_merchant_settlement_lines l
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
            and (p_period_end is null or coalesce(st.confirmed_at, st.created_at) < p_period_end)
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
            and (p_period_end is null or adj.occurred_at < p_period_end)
          group by adj.currency
        ) x
      ), '{}'::jsonb),
      'source_freshness_occurred_at', (select max(ps.source_occurred_at) from per_seller ps),
      'source_freshness_at', (select max(ps.source_occurred_at) from per_seller ps)
    )
  )
  into v_payload
  from (select 1) _;

  v_rows := coalesce(v_payload->'rows', '[]'::jsonb);
  v_sellers_with_activity := coalesce((v_payload->>'sellers_with_activity')::integer, 0);
  v_total := coalesce((v_payload->>'seller_total')::integer, 0);
  v_totals := coalesce(v_payload->'program_totals', '{}'::jsonb)
    || jsonb_build_object(
      'total_sellers', v_total,
      'sellers_with_activity', v_sellers_with_activity,
      'orphan_membership_count', coalesce((v_payload->>'orphan_membership_count')::integer, 0)
    );

  v_availability := case
    when v_total = 0 then 'empty_verified'
    when v_sellers_with_activity = 0 then 'empty_verified'
    else 'populated'
  end;

  return jsonb_build_object(
    'ok', true,
    'definition', 'merchant_company_seller_results_v3',
    'availability', v_availability,
    'page_state', case when v_rows = '[]'::jsonb then 'page_empty' else 'has_rows' end,
    'program_id', v_program,
    'program_key', 'tenant_commercial',
    'period_bound', 'half_open_start_inclusive_end_exclusive',
    'period', jsonb_build_object('start_iso', p_period_start, 'end_iso', p_period_end),
    'pagination', jsonb_build_object(
      'limit', v_limit,
      'offset', v_offset,
      'total_sellers', v_total
    ),
    'program_totals', v_totals,
    'rows', v_rows,
    'seller_label_source', 'null_core_agent2_directory_enrichment',
    'eligibility_parity', 'inline_integrity_v2_hotfix_predicates_stable_reader',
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
