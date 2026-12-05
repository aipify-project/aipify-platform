-- HOTFIX (Production) — Finance invoice register DISTINCT ON order-by match
-- Date: 2026-12-05
-- Parent YES: YES_PRODUCTION_PLATFORM_FINANCE_INVOICE_REGISTER_CORRECTION_AIP_INV_000001_V1_20261205
-- Immutable parent SQL: fa84f184 / SHA256 85f7e585… (already applied once)
--
-- Root cause: DISTINCT ON (stripe_invoice_id) did not match leftmost ORDER BY
-- expression (pe.raw_payload->>'invoice') — PostgreSQL 42P10.
-- Fix: DISTINCT ON ((pe.raw_payload->>'invoice')) to match ORDER BY.
-- Additive CREATE OR REPLACE of one function only. No row mutations.
-- STRIPE_WRITES=NO · FINANCIAL_MUTATIONS=NO · AUTOMATIC_ROLLBACK=NO

begin;

create or replace function public.get_platform_finance_invoice_register(
  p_verified_cash_only boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_def text := public._platform_finance_invoice_register_definition_version();
  v_rows jsonb := '[]'::jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'Insufficient permissions';
  end if;

  with stored as (
    select
      i.id::text as row_id,
      'stored_invoice'::text as source,
      i.invoice_number as document_number,
      i.status,
      upper(i.currency) as currency,
      i.amount::numeric(14, 2) as amount_major,
      i.customer_id::text as organization_id,
      i.subscription_id::text as subscription_id,
      i.provider_payment_id,
      i.kid_number,
      i.issued_at,
      i.paid_at,
      i.created_at,
      coalesce(c.record_class,
        case
          when i.kid_number like 'KID-PLACEHOLDER%' and i.provider_payment_id is null
            then 'manual_lifetime_placeholder'
          when i.provider_payment_id is not null and i.provider_payment_id like 'in_%'
            then 'verified_stripe_cash'
          else 'other_manual'
        end
      ) as record_class,
      null::text as provider_event_id,
      null::text as stripe_invoice_id,
      null::text as stripe_subscription_id
    from public.invoices i
    left join public.platform_invoice_economic_classifications c on c.invoice_id = i.id
  ),
  stripe_proj as (
    select distinct on ((pe.raw_payload->>'invoice'))
      pe.provider_event_id || ':' || (pe.raw_payload->>'invoice') as row_id,
      'stripe_payment_event_projection'::text as source,
      (pe.raw_payload->>'invoice') as document_number,
      case
        when coalesce(pe.raw_payload->>'payment_status', '') = 'paid' then 'paid'
        else coalesce(pe.raw_payload->>'status', pe.status, 'received')
      end as status,
      upper(nullif(btrim(coalesce(pe.raw_payload->>'currency', '')), '')) as currency,
      case
        when (pe.raw_payload->>'amount_total') ~ '^[0-9]+(\.[0-9]+)?$'
          then round((pe.raw_payload->>'amount_total')::numeric / 100.0, 2)
        else null
      end as amount_major,
      pe.customer_id::text as organization_id,
      null::text as subscription_id,
      (pe.raw_payload->>'invoice') as provider_payment_id,
      null::text as kid_number,
      pe.created_at as issued_at,
      pe.created_at as paid_at,
      pe.created_at,
      'verified_stripe_cash'::text as record_class,
      pe.provider_event_id,
      (pe.raw_payload->>'invoice') as stripe_invoice_id,
      (pe.raw_payload->>'subscription') as stripe_subscription_id
    from public.payment_events pe
    where pe.provider = 'stripe'
      and pe.provider_event_id like 'evt_%'
      and coalesce(pe.status, '') <> 'superseded_by_canonical_evt'
      and (
        pe.event_type = 'payment_succeeded'
        or pe.event_type ilike '%payment_succeeded%'
      )
      and coalesce(pe.raw_payload->>'invoice', '') like 'in_%'
      -- Do not project a Stripe invoice that is already stored with the same provider_payment_id.
      and not exists (
        select 1
        from public.invoices i2
        where i2.provider_payment_id = (pe.raw_payload->>'invoice')
      )
    order by
      (pe.raw_payload->>'invoice'),
      case when pe.provider_event_id like 'evt_%' then 0 else 1 end,
      pe.created_at desc nulls last
  ),
  unioned as (
    select * from stored
    union all
    select * from stripe_proj
  ),
  filtered as (
    select *
    from unioned u
    where (
      not p_verified_cash_only
      or u.record_class = 'verified_stripe_cash'
    )
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'row_id', f.row_id,
        'source', f.source,
        'document_number', f.document_number,
        'status', f.status,
        'currency', f.currency,
        'amount_major', f.amount_major,
        'organization_id', f.organization_id,
        'subscription_id', f.subscription_id,
        'provider_payment_id', f.provider_payment_id,
        'kid_number', f.kid_number,
        'issued_at', f.issued_at,
        'paid_at', f.paid_at,
        'created_at', f.created_at,
        'record_class', f.record_class,
        'provider_event_id', f.provider_event_id,
        'stripe_invoice_id', f.stripe_invoice_id,
        'stripe_subscription_id', f.stripe_subscription_id,
        'definition_version', v_def
      )
      order by f.created_at desc nulls last, f.document_number
    ),
    '[]'::jsonb
  )
  into v_rows
  from filtered f;

  return jsonb_build_object(
    'definition_version', v_def,
    'verified_cash_only', p_verified_cash_only,
    'state', 'value',
    'rows', v_rows,
    'notes', jsonb_build_object(
      'cash_vs_placeholder',
        'Verified cash requires Stripe evidence (evt_/in_). Manual Lifetime placeholders are entitlement documents, not cash.',
      'dedupe',
        'Stripe projections skip invoices already stored with the same provider_payment_id. payment_events are never duplicated by this RPC.',
      'lifetime_entitlement',
        'Lifetime subscription entitlement is preserved independently of invoice economic class.',
      'fx_note',
        'Currencies are never mixed. Cross-currency totals require a separate approved FX contract.'
    )
  );
end;
$$;


revoke all on function public.get_platform_finance_invoice_register(boolean) from public, anon;
grant execute on function public.get_platform_finance_invoice_register(boolean) to authenticated, service_role;

commit;
