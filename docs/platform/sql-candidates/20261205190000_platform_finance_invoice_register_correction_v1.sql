-- PLATFORM FINANCE — Invoice register correction V1 (SEALED CANDIDATE)
-- Date: 2026-12-05
-- Feature owner: PLATFORM ADMIN
-- SQL_APPLY=NO until exact owner YES:
--   YES_PRODUCTION_PLATFORM_FINANCE_INVOICE_REGISTER_CORRECTION_AIP_INV_000001_V1_20261205
-- Target when authorized: Production qbcqoixhrvhnuwphefvw (Staging optional first)
--
-- Intent:
--   1) Reclassify AIP-INV-000001 as manual Lifetime placeholder (no delete, no amount overwrite)
--   2) Exclude placeholder from verified-cash invoice read model
--   3) Project genuine Stripe SPA NOK 499 (in_1UhA4YJY… / evt_1UhA4zJY…) into the same read model
--   4) Prevent duplicate invoice / payment_event rows (projection only; no payment_events writes)
--
-- Preserve:
--   Lifetime subscription bf8a5bcc-92b6-4f1e-bc65-de8c1bafb26f
--   invoices row 5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf (history retained)
--   payment_events evt_1UhA4zJYPkrdM68VOOjFcV3j
--   sales_partner_paid_license_activations for that evt_
--
-- STRIPE_WRITES=NO · DELETE=NO · AUTOMATIC_ROLLBACK=NO

begin;

create table if not exists public.platform_invoice_economic_classifications (
  invoice_id uuid primary key references public.invoices (id),
  record_class text not null
    check (record_class in (
      'verified_stripe_cash',
      'manual_lifetime_placeholder',
      'entitlement_document',
      'other_manual'
    )),
  reason text not null,
  classified_at timestamptz not null default now(),
  classified_by text not null default 'platform_finance_invoice_register_correction_v1',
  definition_version text not null default 'finance_invoice_register_v1_20261205'
);

revoke all on table public.platform_invoice_economic_classifications from public, anon;
grant select on table public.platform_invoice_economic_classifications to authenticated, service_role;

comment on table public.platform_invoice_economic_classifications is
  'Economic classification for Finance invoice register. Placeholders are not verified Stripe cash.';

-- Idempotent reclassification of AIP-INV-000001 (amounts/currency untouched).
insert into public.platform_invoice_economic_classifications (
  invoice_id,
  record_class,
  reason,
  definition_version
)
select
  i.id,
  'manual_lifetime_placeholder',
  'Pilot manual Lifetime placeholder: KID-PLACEHOLDER, null provider_payment_id, no Stripe cash evidence. Status=paid is not verified cash.',
  'finance_invoice_register_v1_20261205'
from public.invoices i
where i.invoice_number = 'AIP-INV-000001'
  and i.id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf'
  and i.amount = 299.00
  and upper(i.currency) = 'EUR'
  and i.kid_number = 'KID-PLACEHOLDER-000001'
  and i.provider_payment_id is null
on conflict (invoice_id) do update
set
  record_class = excluded.record_class,
  reason = excluded.reason,
  classified_at = now(),
  classified_by = excluded.classified_by,
  definition_version = excluded.definition_version;

create or replace function public._platform_finance_invoice_register_definition_version()
returns text
language sql
immutable
as $$
  select 'finance_invoice_register_v1_20261205'::text;
$$;

revoke all on function public._platform_finance_invoice_register_definition_version() from public, anon;
grant execute on function public._platform_finance_invoice_register_definition_version() to authenticated, service_role;

-- Unified Finance invoice register read model (authoritative for Platform surfaces).
-- verified_cash_only=true excludes manual Lifetime placeholders and entitlement docs.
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
    select distinct on (stripe_invoice_id)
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

-- Preserve guards (abort if genuine cash / Lifetime / placeholder identity drift).
do $$
declare
  v_pe int;
  v_spa int;
  v_life int;
  v_inv int;
  v_cls int;
begin
  select count(*) into v_pe
  from public.payment_events
  where provider = 'stripe'
    and provider_event_id = 'evt_1UhA4zJYPkrdM68VOOjFcV3j'
    and event_type = 'payment_succeeded'
    and (raw_payload->>'amount_total') = '49900'
    and lower(raw_payload->>'currency') = 'nok'
    and (raw_payload->>'invoice') = 'in_1UhA4YJYPkrdM68V13P7M7DG';

  select count(*) into v_spa
  from public.sales_partner_paid_license_activations
  where payment_ref = 'evt_1UhA4zJYPkrdM68VOOjFcV3j'
    and license_level_key = 'starter';

  select count(*) into v_life
  from public.subscriptions
  where id = 'bf8a5bcc-92b6-4f1e-bc65-de8c1bafb26f'
    and status = 'active'
    and billing_cycle = 'lifetime';

  select count(*) into v_inv
  from public.invoices
  where id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf'
    and invoice_number = 'AIP-INV-000001'
    and amount = 299.00
    and upper(currency) = 'EUR';

  select count(*) into v_cls
  from public.platform_invoice_economic_classifications
  where invoice_id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf'
    and record_class = 'manual_lifetime_placeholder';

  if v_pe < 1 then
    raise exception 'ABORT: preserve NOK 499 Stripe payment_events missing';
  end if;
  if v_spa < 1 then
    raise exception 'ABORT: preserve SPA starter activation missing';
  end if;
  if v_life < 1 then
    raise exception 'ABORT: preserve Lifetime subscription missing/inactive';
  end if;
  if v_inv < 1 then
    raise exception 'ABORT: preserve AIP-INV-000001 historical row missing or amount altered';
  end if;
  if v_cls < 1 then
    raise exception 'ABORT: placeholder classification missing';
  end if;
end $$;

commit;
