-- CANDIDATE ONLY — do not apply without exact owner YES.
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V1
-- Company-level seller results for tenant_commercial (Agent 2 #802 dependency).
-- Distinct from list_sales_partner_merchant_seller_overview (personal seller only).
-- Reuses conversion_events + settlements + memberships. No payouts. No fixtures.
-- Auth: _sp_branding_assert_write_actor (tenant admin/owner) — never seller-only.
-- Depends: Integrity V2 readers LIVE + MERCHANT_LEDGER_CORE_READY App gate.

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
  if to_regclass('public.sales_partner_program_memberships') is null then
    raise exception 'dependency_missing_sales_partner_program_memberships' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_settlement_lines') is null then
    raise exception 'dependency_missing_sales_partner_merchant_settlement_lines' using errcode = 'P0001';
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
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'invalid_program_key',
      'definition', 'merchant_company_seller_results_v1',
      'availability', 'unavailable',
      'program_key', 'tenant_commercial',
      'money_transfer', false,
      'not_personal_seller_overview', true,
      'rows', '[]'::jsonb
    );
  end if;

  v_org := public._sp_branding_resolve_organization();
  -- Company aggregate: tenant write actor (owner/admin), NOT personal seller membership.
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));
  v_offset := greatest(0, coalesce(p_offset, 0));

  select count(*)::integer into v_total
  from public.sales_partner_program_memberships m
  where m.program_id = v_program
    and m.role = 'seller';

  with sellers as (
    select
      m.id as membership_id,
      m.seller_user_id,
      m.status as membership_status,
      -- Never invent names. Agent 2 may enrich display from membership directory.
      null::text as display_name
    from public.sales_partner_program_memberships m
    where m.program_id = v_program
      and m.role = 'seller'
    order by m.id
    limit v_limit
    offset v_offset
  ),
  event_agg as (
    select
      e.seller_membership_id,
      count(*) filter (
        where e.event_kind in ('order_paid', 'subscription_invoice_paid')
          and (p_period_start is null or e.occurred_at >= p_period_start)
          and (p_period_end is null or e.occurred_at <= p_period_end)
      )::integer as verified_sales_count,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select e2.currency, sum(e2.net_eligible_minor)::bigint as total
            from public.sales_partner_merchant_conversion_events e2
            where e2.owner_tenant_id = v_org
              and e2.program_id = v_program
              and e2.seller_membership_id = e.seller_membership_id
              and e2.event_kind in ('order_paid', 'subscription_invoice_paid')
              and (p_period_start is null or e2.occurred_at >= p_period_start)
              and (p_period_end is null or e2.occurred_at <= p_period_end)
            group by e2.currency
          ) x
        ),
        '{}'::jsonb
      ) as net_revenue_minor_by_currency,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select e2.currency, sum(coalesce(e2.commission_minor, 0))::bigint as total
            from public.sales_partner_merchant_conversion_events e2
            where e2.owner_tenant_id = v_org
              and e2.program_id = v_program
              and e2.seller_membership_id = e.seller_membership_id
              and e2.event_kind in ('order_paid', 'subscription_invoice_paid')
              and e2.status in ('registered', 'pending_qualification', 'awaiting_qualification')
              and (p_period_start is null or e2.occurred_at >= p_period_start)
              and (p_period_end is null or e2.occurred_at <= p_period_end)
            group by e2.currency
          ) x
        ),
        '{}'::jsonb
      ) as commission_pending_minor_by_currency,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select e2.currency, sum(coalesce(e2.commission_minor, 0))::bigint as total
            from public.sales_partner_merchant_conversion_events e2
            where e2.owner_tenant_id = v_org
              and e2.program_id = v_program
              and e2.seller_membership_id = e.seller_membership_id
              and e2.event_kind in ('order_paid', 'subscription_invoice_paid')
              and e2.status = 'earned'
              and (p_period_start is null or e2.occurred_at >= p_period_start)
              and (p_period_end is null or e2.occurred_at <= p_period_end)
            group by e2.currency
          ) x
        ),
        '{}'::jsonb
      ) as commission_earned_minor_by_currency,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select e2.currency, sum(coalesce(e2.commission_minor, 0))::bigint as total
            from public.sales_partner_merchant_conversion_events e2
            where e2.owner_tenant_id = v_org
              and e2.program_id = v_program
              and e2.seller_membership_id = e.seller_membership_id
              and e2.event_kind in ('order_paid', 'subscription_invoice_paid')
              and e2.status = 'earned'
              and (p_period_start is null or e2.occurred_at >= p_period_start)
              and (p_period_end is null or e2.occurred_at <= p_period_end)
              and not exists (
                select 1
                from public.sales_partner_merchant_settlement_lines l
                where l.conversion_event_id = e2.id
                  and l.line_status in ('reserved', 'paid_locked')
              )
            group by e2.currency
          ) x
        ),
        '{}'::jsonb
      ) as commission_eligible_minor_by_currency,
      count(*) filter (
        where e.event_kind in (
          'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
        )
          and (p_period_start is null or e.occurred_at >= p_period_start)
          and (p_period_end is null or e.occurred_at <= p_period_end)
      )::integer as refund_chargeback_count,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select e2.currency, sum(abs(e2.net_eligible_minor))::bigint as total
            from public.sales_partner_merchant_conversion_events e2
            where e2.owner_tenant_id = v_org
              and e2.program_id = v_program
              and e2.seller_membership_id = e.seller_membership_id
              and e2.event_kind in (
                'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
              )
              and (p_period_start is null or e2.occurred_at >= p_period_start)
              and (p_period_end is null or e2.occurred_at <= p_period_end)
            group by e2.currency
          ) x
        ),
        '{}'::jsonb
      ) as refund_chargeback_minor_by_currency,
      max(e.occurred_at) filter (
        where (p_period_start is null or e.occurred_at >= p_period_start)
          and (p_period_end is null or e.occurred_at <= p_period_end)
      ) as max_event_at
    from public.sales_partner_merchant_conversion_events e
    where e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.seller_membership_id is not null
    group by e.seller_membership_id
  ),
  settle_agg as (
    select
      s.seller_membership_id,
      coalesce(
        (
          select jsonb_object_agg(x.currency, x.total)
          from (
            select s2.currency, sum(s2.amount_minor)::bigint as total
            from public.sales_partner_merchant_settlements s2
            where s2.owner_tenant_id = v_org
              and s2.program_id = v_program
              and s2.seller_membership_id = s.seller_membership_id
              and s2.status in ('paid', 'confirmed')
              and (
                p_period_start is null
                or coalesce(s2.confirmed_at, s2.created_at) >= p_period_start
              )
              and (
                p_period_end is null
                or coalesce(s2.confirmed_at, s2.created_at) <= p_period_end
              )
            group by s2.currency
          ) x
        ),
        '{}'::jsonb
      ) as commission_settled_minor_by_currency,
      max(coalesce(s.confirmed_at, s.created_at)) filter (
        where (
          p_period_start is null
          or coalesce(s.confirmed_at, s.created_at) >= p_period_start
        )
          and (
            p_period_end is null
            or coalesce(s.confirmed_at, s.created_at) <= p_period_end
          )
      ) as max_settlement_at
    from public.sales_partner_merchant_settlements s
    where s.owner_tenant_id = v_org
      and s.program_id = v_program
      and s.seller_membership_id is not null
    group by s.seller_membership_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'seller_membership_id', s.membership_id,
    'seller_user_id', s.seller_user_id,
    'display_name', s.display_name,
    'active_status', case
      when s.membership_status = 'active' then 'active'
      when s.membership_status = 'invited' then 'invited'
      when s.membership_status = 'suspended' then 'suspended'
      when s.membership_status in ('inactive', 'removed', 'declined') then 'inactive'
      else 'other'
    end,
    'verified_sales_count', coalesce(ea.verified_sales_count, 0),
    'verified_orders_count', coalesce(ea.verified_sales_count, 0),
    'net_revenue_minor_by_currency', coalesce(ea.net_revenue_minor_by_currency, '{}'::jsonb),
    'commission_pending_minor_by_currency', coalesce(ea.commission_pending_minor_by_currency, '{}'::jsonb),
    'commission_earned_minor_by_currency', coalesce(ea.commission_earned_minor_by_currency, '{}'::jsonb),
    'commission_eligible_minor_by_currency', coalesce(ea.commission_eligible_minor_by_currency, '{}'::jsonb),
    'commission_settled_minor_by_currency', coalesce(sa.commission_settled_minor_by_currency, '{}'::jsonb),
    'refund_chargeback_count', coalesce(ea.refund_chargeback_count, 0),
    'refund_chargeback_minor_by_currency', coalesce(ea.refund_chargeback_minor_by_currency, '{}'::jsonb),
    'source_updated_at', greatest(ea.max_event_at, sa.max_settlement_at)
  ) order by s.membership_id), '[]'::jsonb)
  into v_rows
  from sellers s
  left join event_agg ea on ea.seller_membership_id = s.membership_id
  left join settle_agg sa on sa.seller_membership_id = s.membership_id;

  return jsonb_build_object(
    'ok', true,
    'definition', 'merchant_company_seller_results_v1',
    'availability', case
      when v_total = 0 then 'empty_verified'
      when v_rows = '[]'::jsonb then 'empty_verified'
      when not exists (
        select 1
        from jsonb_array_elements(v_rows) r
        where coalesce((r->>'verified_sales_count')::int, 0) > 0
           or coalesce((r->>'refund_chargeback_count')::int, 0) > 0
           or (r->'commission_settled_minor_by_currency') <> '{}'::jsonb
      ) then 'empty_verified'
      else 'populated'
    end,
    'program_id', v_program,
    'program_key', 'tenant_commercial',
    'period', jsonb_build_object(
      'start_iso', p_period_start,
      'end_iso', p_period_end
    ),
    'pagination', jsonb_build_object(
      'limit', v_limit,
      'offset', v_offset,
      'total_sellers', v_total
    ),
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
