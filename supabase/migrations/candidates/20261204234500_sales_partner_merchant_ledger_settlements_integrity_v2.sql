-- CANDIDATE ONLY — do not apply without exact owner YES + SHA256.
-- Sales Commission Center V1 integrity correction (supersedes REJECTED
--   20261204230000_sales_partner_merchant_ledger_readers_settlements_v1.sql
--   SHA256 b7fd39a51d671f38334eed0b05ff744bf6b6614b47558ea2e6f5b3e6aa597a55).
-- Readers + settlement writers with: earned/payable eligibility, durable
-- idempotency + payload mismatch, reservation release without history delete,
-- trust audit, RLS on settlement_lines. money_transfer=false always.
-- Depends: Y2 tables + _sp_branding_* + _sp_merchant_resolve_tenant_commercial_program
--   + record_trust_audit_event.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT touch Growth Partners / CSP. No Stripe / email / bank transfer.

begin;

do $dep$
begin
  if to_regclass('public.sales_partner_merchant_conversion_events') is null then
    raise exception 'dependency_missing_sales_partner_merchant_conversion_events' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_merchant_settlements') is null then
    raise exception 'dependency_missing_sales_partner_merchant_settlements' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.record_trust_audit_event(uuid, text, text, text, text, text, uuid, jsonb)') is null then
    raise exception 'dependency_missing_record_trust_audit_event' using errcode = 'P0001';
  end if;
end;
$dep$;

-- Extended settlement status vocabulary (additive; keep legacy recorded/confirmed/void).
alter table public.sales_partner_merchant_settlements
  drop constraint if exists sales_partner_merchant_settlements_status_check;

alter table public.sales_partner_merchant_settlements
  add constraint sales_partner_merchant_settlements_status_check
  check (status in (
    'ready',
    'in_progress',
    'approved_for_payout',
    'paid',
    'on_hold',
    'missing_payout_info',
    'payout_exception',
    'recorded',
    'confirmed',
    'void'
  ));

-- Durable scoped idempotency (never notes).
create table if not exists public.sales_partner_merchant_settlement_idempotency (
  id uuid primary key default gen_random_uuid(),
  owner_tenant_id uuid not null,
  program_id uuid not null,
  operation text not null check (operation in ('create_settlement', 'transition_settlement')),
  idempotency_key text not null,
  payload_hash text not null,
  settlement_id uuid,
  result_jsonb jsonb not null,
  created_by_auth_user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, operation, idempotency_key)
);

alter table public.sales_partner_merchant_settlement_idempotency enable row level security;
revoke all on table public.sales_partner_merchant_settlement_idempotency from public, anon, authenticated;

-- Settlement lines: append-only history; active reservation uniqueness via partial index.
create table if not exists public.sales_partner_merchant_settlement_lines (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.sales_partner_merchant_settlements(id),
  owner_tenant_id uuid not null,
  program_id uuid not null,
  conversion_event_id uuid not null references public.sales_partner_merchant_conversion_events(id),
  commission_minor bigint not null,
  currency text not null,
  line_status text not null default 'reserved'
    check (line_status in ('reserved', 'released', 'paid_locked')),
  reserved_at timestamptz not null default now(),
  released_at timestamptz,
  release_reason text,
  created_at timestamptz not null default now()
);

create unique index if not exists sales_partner_merchant_settlement_lines_active_uniq
  on public.sales_partner_merchant_settlement_lines (owner_tenant_id, program_id, conversion_event_id)
  where line_status in ('reserved', 'paid_locked');

create index if not exists sales_partner_merchant_settlement_lines_settlement_idx
  on public.sales_partner_merchant_settlement_lines (settlement_id);

alter table public.sales_partner_merchant_settlement_lines enable row level security;
revoke all on table public.sales_partner_merchant_settlement_lines from public, anon, authenticated;

-- Eligibility: verified earned + payable + no refund/chargeback/cancel after + unreserved.
create or replace function public._sp_merchant_conversion_settlement_eligible(
  p_owner_tenant_id uuid,
  p_program_id uuid,
  p_conversion_event_id uuid,
  p_seller_membership_id uuid,
  p_currency text
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_row public.sales_partner_merchant_conversion_events%rowtype;
begin
  select * into v_row
  from public.sales_partner_merchant_conversion_events e
  where e.id = p_conversion_event_id
    and e.owner_tenant_id = p_owner_tenant_id
    and e.program_id = p_program_id
  for share;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'conversion_not_found');
  end if;
  if v_row.seller_membership_id is distinct from p_seller_membership_id then
    return jsonb_build_object('ok', false, 'reason', 'seller_mismatch');
  end if;
  if v_row.currency is distinct from p_currency then
    return jsonb_build_object('ok', false, 'reason', 'currency_mismatch');
  end if;
  if coalesce(v_row.commission_minor, 0) <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'commission_not_positive');
  end if;
  -- Registered-only / pending is insufficient.
  if v_row.status is distinct from 'earned' then
    return jsonb_build_object('ok', false, 'reason', 'commission_not_earned', 'status', v_row.status);
  end if;
  if v_row.event_kind not in ('order_paid', 'subscription_invoice_paid') then
    return jsonb_build_object('ok', false, 'reason', 'event_kind_not_payable', 'event_kind', v_row.event_kind);
  end if;
  -- Reconcile refunds / chargebacks / cancellations / partial refunds on same economic order.
  if exists (
    select 1
    from public.sales_partner_merchant_conversion_events adj
    where adj.owner_tenant_id = p_owner_tenant_id
      and adj.program_id = p_program_id
      and adj.provider_order_id = v_row.provider_order_id
      and adj.id is distinct from v_row.id
      and adj.event_kind in (
        'order_refunded',
        'order_partial_refund',
        'order_cancelled',
        'chargeback'
      )
      and adj.occurred_at >= v_row.occurred_at
  ) then
    return jsonb_build_object('ok', false, 'reason', 'refund_or_adjustment_blocks_settlement');
  end if;
  if exists (
    select 1
    from public.sales_partner_merchant_settlement_lines l
    where l.owner_tenant_id = p_owner_tenant_id
      and l.program_id = p_program_id
      and l.conversion_event_id = p_conversion_event_id
      and l.line_status in ('reserved', 'paid_locked')
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already_reserved_or_paid');
  end if;

  return jsonb_build_object(
    'ok', true,
    'commission_minor', v_row.commission_minor,
    'currency', v_row.currency,
    'conversion_event_id', v_row.id
  );
end;
$function$;

revoke all on function public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

create or replace function public.list_sales_partner_merchant_conversion_events(
  p_program_key text default 'tenant_commercial',
  p_limit integer default 100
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
  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'definition', 'merchant_conversion_events_v1',
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'provider', e.provider,
        'provider_event_id', e.provider_event_id,
        'provider_order_id', e.provider_order_id,
        'event_kind', e.event_kind,
        'currency', e.currency,
        'net_eligible_minor', e.net_eligible_minor,
        'commission_minor', e.commission_minor,
        'status', e.status,
        'sales_link_token', e.sales_link_token,
        'seller_membership_id', e.seller_membership_id,
        'occurred_at', e.occurred_at,
        'created_at', e.created_at
      ) order by e.occurred_at desc)
      from (
        select *
        from public.sales_partner_merchant_conversion_events e
        where e.owner_tenant_id = v_org
          and e.program_id = v_program
        order by e.occurred_at desc
        limit v_limit
      ) e
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.list_sales_partner_merchant_commission_ledger(
  p_program_key text default 'tenant_commercial',
  p_limit integer default 100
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
  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'definition', 'merchant_commission_ledger_from_conversion_events_v1',
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'conversion_event_id', e.id,
        'provider_order_id', e.provider_order_id,
        'currency', e.currency,
        'net_eligible_minor', e.net_eligible_minor,
        'commission_minor', coalesce(e.commission_minor, 0),
        'payment_status', case
          when e.event_kind in ('order_refunded', 'order_cancelled', 'chargeback') then 'refunded'
          when e.event_kind = 'order_partial_refund' then 'partially_refunded'
          when e.event_kind in ('order_paid', 'subscription_invoice_paid') then 'payment_confirmed'
          else 'registered'
        end,
        'earning_status', e.status,
        'seller_membership_id', e.seller_membership_id,
        'occurred_at', e.occurred_at,
        'rule_snapshot', e.commission_rule_snapshot,
        'actively_reserved', exists (
          select 1 from public.sales_partner_merchant_settlement_lines l
          where l.owner_tenant_id = v_org
            and l.program_id = v_program
            and l.conversion_event_id = e.id
            and l.line_status in ('reserved', 'paid_locked')
        )
      ) order by e.occurred_at desc)
      from (
        select *
        from public.sales_partner_merchant_conversion_events e
        where e.owner_tenant_id = v_org
          and e.program_id = v_program
        order by e.occurred_at desc
        limit v_limit
      ) e
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.list_sales_partner_merchant_settlements(
  p_program_key text default 'tenant_commercial',
  p_limit integer default 100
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
  v_limit := greatest(1, least(coalesce(p_limit, 100), 500));

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'definition', 'merchant_settlements_v1',
    'settlements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'seller_membership_id', s.seller_membership_id,
        'currency', s.currency,
        'amount_minor', s.amount_minor,
        'status', s.status,
        'external_reference', s.external_reference,
        'notes', s.notes,
        'created_at', s.created_at,
        'confirmed_at', s.confirmed_at,
        'line_count', (
          select count(*)::integer
          from public.sales_partner_merchant_settlement_lines l
          where l.settlement_id = s.id
            and l.owner_tenant_id = v_org
        ),
        'active_line_count', (
          select count(*)::integer
          from public.sales_partner_merchant_settlement_lines l
          where l.settlement_id = s.id
            and l.owner_tenant_id = v_org
            and l.line_status in ('reserved', 'paid_locked')
        )
      ) order by s.created_at desc)
      from (
        select *
        from public.sales_partner_merchant_settlements s
        where s.owner_tenant_id = v_org
          and s.program_id = v_program
        order by s.created_at desc
        limit v_limit
      ) s
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.list_sales_partner_merchant_seller_overview(
  p_program_key text default 'tenant_commercial',
  p_limit integer default 100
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
  v_membership uuid;
  v_limit integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_org := public._sp_branding_resolve_organization();
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select m.id into v_membership
  from public.sales_partner_program_memberships m
  where m.program_id = v_program
    and m.seller_user_id = auth.uid()
    and m.role = 'seller'
    and m.status = 'active'
  limit 1;

  if v_membership is null then
    return jsonb_build_object('ok', false, 'reason', 'seller_not_active');
  end if;

  v_limit := greatest(1, least(coalesce(p_limit, 100), 200));

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'membership_id', v_membership,
    'definition', 'merchant_seller_overview_v1',
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'provider_order_id', e.provider_order_id,
        'currency', e.currency,
        'net_eligible_minor', e.net_eligible_minor,
        'commission_minor', e.commission_minor,
        'status', e.status,
        'occurred_at', e.occurred_at
      ) order by e.occurred_at desc)
      from (
        select *
        from public.sales_partner_merchant_conversion_events e
        where e.owner_tenant_id = v_org
          and e.program_id = v_program
          and e.seller_membership_id = v_membership
        order by e.occurred_at desc
        limit v_limit
      ) e
    ), '[]'::jsonb),
    'settlements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'currency', s.currency,
        'amount_minor', s.amount_minor,
        'status', s.status,
        'created_at', s.created_at,
        'confirmed_at', s.confirmed_at
      ) order by s.created_at desc)
      from (
        select *
        from public.sales_partner_merchant_settlements s
        where s.owner_tenant_id = v_org
          and s.program_id = v_program
          and s.seller_membership_id = v_membership
        order by s.created_at desc
        limit v_limit
      ) s
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.create_sales_partner_merchant_settlement(
  p_program_key text,
  p_seller_membership_id uuid,
  p_currency text,
  p_conversion_event_ids uuid[],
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
  v_currency text;
  v_settlement_id uuid;
  v_total bigint := 0;
  v_event_id uuid;
  v_elig jsonb;
  v_ids uuid[];
  v_payload_hash text;
  v_idem text;
  v_prior public.sales_partner_merchant_settlement_idempotency%rowtype;
  v_result jsonb;
  v_commission bigint;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_idem := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_idem is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;
  if p_seller_membership_id is null then
    return jsonb_build_object('ok', false, 'reason', 'seller_required');
  end if;
  if p_conversion_event_ids is null or cardinality(p_conversion_event_ids) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'lines_required');
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;
  v_currency := upper(trim(coalesce(p_currency, '')));
  if v_currency !~ '^[A-Z]{3}$' then
    return jsonb_build_object('ok', false, 'reason', 'currency_invalid');
  end if;

  -- Canonical ordered id list for payload hash + concurrent-safe processing.
  select array_agg(x order by x) into v_ids
  from (select distinct unnest(p_conversion_event_ids) as x) d;

  if v_ids is null or cardinality(v_ids) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'lines_required');
  end if;

  v_payload_hash := md5(
    v_key || '|' || p_seller_membership_id::text || '|' || v_currency || '|' ||
    array_to_string(v_ids::text[], ',')
  );

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_prior
  from public.sales_partner_merchant_settlement_idempotency i
  where i.owner_tenant_id = v_org
    and i.program_id = v_program
    and i.operation = 'create_settlement'
    and i.idempotency_key = v_idem
  for update;

  if found then
    if v_prior.payload_hash is distinct from v_payload_hash then
      return jsonb_build_object(
        'ok', false,
        'reason', 'idempotency_payload_mismatch',
        'idempotency_key', v_idem
      );
    end if;
    return v_prior.result_jsonb || jsonb_build_object('replay', true);
  end if;

  if not exists (
    select 1 from public.sales_partner_program_memberships m
    where m.id = p_seller_membership_id
      and m.program_id = v_program
      and m.role = 'seller'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'seller_not_found');
  end if;

  insert into public.sales_partner_merchant_settlements (
    program_id, owner_tenant_id, seller_membership_id, currency, amount_minor, status,
    notes, created_by_auth_user_id
  ) values (
    v_program, v_org, p_seller_membership_id, v_currency, 0, 'ready',
    null, auth.uid()
  )
  returning id into v_settlement_id;

  foreach v_event_id in array v_ids loop
    v_elig := public._sp_merchant_conversion_settlement_eligible(
      v_org, v_program, v_event_id, p_seller_membership_id, v_currency
    );
    if coalesce((v_elig->>'ok')::boolean, false) is not true then
      raise exception 'settlement_line_ineligible:%:%', v_event_id, v_elig->>'reason'
        using errcode = 'P0001';
    end if;
    v_commission := (v_elig->>'commission_minor')::bigint;

    insert into public.sales_partner_merchant_settlement_lines (
      settlement_id, owner_tenant_id, program_id, conversion_event_id,
      commission_minor, currency, line_status
    ) values (
      v_settlement_id, v_org, v_program, v_event_id,
      v_commission, v_currency, 'reserved'
    );
    v_total := v_total + v_commission;
  end loop;

  update public.sales_partner_merchant_settlements
  set amount_minor = v_total
  where id = v_settlement_id
    and owner_tenant_id = v_org;

  v_result := jsonb_build_object(
    'ok', true,
    'settlement_id', v_settlement_id,
    'amount_minor', v_total,
    'currency', v_currency,
    'status', 'ready',
    'idempotency_key', v_idem,
    'payload_hash', v_payload_hash,
    'money_transfer', false
  );

  begin
    insert into public.sales_partner_merchant_settlement_idempotency (
      owner_tenant_id, program_id, operation, idempotency_key, payload_hash,
      settlement_id, result_jsonb, created_by_auth_user_id
    ) values (
      v_org, v_program, 'create_settlement', v_idem, v_payload_hash,
      v_settlement_id, v_result, auth.uid()
    );
  exception
    when unique_violation then
      select * into v_prior
      from public.sales_partner_merchant_settlement_idempotency i
      where i.owner_tenant_id = v_org
        and i.program_id = v_program
        and i.operation = 'create_settlement'
        and i.idempotency_key = v_idem;
      if v_prior.payload_hash is distinct from v_payload_hash then
        raise exception 'idempotency_payload_mismatch' using errcode = 'P0001';
      end if;
      -- Concurrent winner — roll back this attempt's settlement via exception path.
      raise exception 'idempotency_concurrent_replay' using errcode = 'P0001';
  end;

  perform public.record_trust_audit_event(
    v_org,
    'sales_partner_merchant_settlement_create',
    'success',
    'sales_commission_center',
    'settlement_created',
    'rpc',
    null,
    jsonb_build_object(
      'settlement_id', v_settlement_id,
      'previous_status', null,
      'new_status', 'ready',
      'external_reference', null,
      'reason', 'create_settlement',
      'amount_minor', v_total,
      'currency', v_currency,
      'idempotency_key', v_idem,
      'payload_hash', v_payload_hash,
      'actor_auth_user_id', auth.uid(),
      'money_transfer', false
    )
  );

  return v_result;
end;
$function$;

create or replace function public.transition_sales_partner_merchant_settlement(
  p_settlement_id uuid,
  p_to_status text,
  p_external_reference text default null,
  p_notes text default null,
  p_confirmation boolean default false,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_merchant_settlements%rowtype;
  v_to text;
  v_allowed boolean := false;
  v_idem text;
  v_payload_hash text;
  v_prior public.sales_partner_merchant_settlement_idempotency%rowtype;
  v_result jsonb;
  v_line record;
  v_prev text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  v_idem := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_idem is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_to := trim(coalesce(p_to_status, ''));
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  v_payload_hash := md5(
    coalesce(p_settlement_id::text, '') || '|' || v_to || '|' ||
    coalesce(nullif(trim(coalesce(p_external_reference, '')), ''), '') || '|' ||
    coalesce(nullif(trim(coalesce(p_notes, '')), ''), '')
  );

  select * into v_prior
  from public.sales_partner_merchant_settlement_idempotency i
  where i.owner_tenant_id = v_org
    and i.program_id = v_program
    and i.operation = 'transition_settlement'
    and i.idempotency_key = v_idem
  for update;

  if found then
    if v_prior.payload_hash is distinct from v_payload_hash then
      return jsonb_build_object(
        'ok', false,
        'reason', 'idempotency_payload_mismatch',
        'idempotency_key', v_idem
      );
    end if;
    return v_prior.result_jsonb || jsonb_build_object('replay', true);
  end if;

  select * into v_row
  from public.sales_partner_merchant_settlements s
  where s.id = p_settlement_id
    and s.owner_tenant_id = v_org
    and s.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'settlement_not_found');
  end if;

  v_prev := v_row.status;

  if v_row.status in ('ready', 'recorded') and v_to = 'in_progress' then
    v_allowed := true;
  elsif v_row.status = 'in_progress' and v_to in ('approved_for_payout', 'on_hold', 'missing_payout_info') then
    v_allowed := true;
  elsif v_row.status = 'approved_for_payout' and v_to in ('paid', 'payout_exception', 'on_hold') then
    v_allowed := true;
  elsif v_row.status in ('on_hold', 'missing_payout_info', 'payout_exception') and v_to in ('in_progress', 'approved_for_payout') then
    v_allowed := true;
  elsif v_row.status in ('ready', 'in_progress', 'approved_for_payout', 'on_hold', 'missing_payout_info', 'recorded')
        and v_to = 'void' then
    v_allowed := true;
  end if;

  if not v_allowed then
    return jsonb_build_object(
      'ok', false,
      'reason', 'transition_forbidden',
      'from_status', v_row.status,
      'to_status', v_to
    );
  end if;

  if v_to = 'paid' and nullif(trim(coalesce(p_external_reference, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'external_reference_required_for_paid');
  end if;

  -- Before approval / paid: re-reconcile every reserved line (refunds/adjustments).
  if v_to in ('approved_for_payout', 'paid') then
    for v_line in
      select *
      from public.sales_partner_merchant_settlement_lines l
      where l.settlement_id = v_row.id
        and l.owner_tenant_id = v_org
        and l.line_status = 'reserved'
      for update
    loop
      -- Temporarily treat as unreserved for eligibility helper by checking components
      -- without the already_reserved_or_paid self-hit: inline checks.
      if not exists (
        select 1 from public.sales_partner_merchant_conversion_events e
        where e.id = v_line.conversion_event_id
          and e.owner_tenant_id = v_org
          and e.program_id = v_program
          and e.status = 'earned'
          and e.event_kind in ('order_paid', 'subscription_invoice_paid')
          and coalesce(e.commission_minor, 0) > 0
          and e.seller_membership_id is not distinct from v_row.seller_membership_id
          and e.currency = v_row.currency
          and not exists (
            select 1 from public.sales_partner_merchant_conversion_events adj
            where adj.owner_tenant_id = v_org
              and adj.program_id = v_program
              and adj.provider_order_id = e.provider_order_id
              and adj.id is distinct from e.id
              and adj.event_kind in (
                'order_refunded', 'order_partial_refund', 'order_cancelled', 'chargeback'
              )
              and adj.occurred_at >= e.occurred_at
          )
      ) then
        return jsonb_build_object(
          'ok', false,
          'reason', 'line_no_longer_payable',
          'conversion_event_id', v_line.conversion_event_id
        );
      end if;
    end loop;
  end if;

  update public.sales_partner_merchant_settlements
  set status = v_to,
      external_reference = case
        when v_to = 'paid' then left(trim(p_external_reference), 200)
        else coalesce(nullif(trim(p_external_reference), ''), external_reference)
      end,
      notes = case
        when nullif(trim(coalesce(p_notes, '')), '') is null then notes
        else left(trim(p_notes), 2000)
      end,
      confirmed_at = case when v_to = 'paid' then now() else confirmed_at end
  where id = v_row.id
    and owner_tenant_id = v_org
  returning * into v_row;

  if v_to = 'void' then
    update public.sales_partner_merchant_settlement_lines
    set line_status = 'released',
        released_at = now(),
        release_reason = 'settlement_void'
    where settlement_id = v_row.id
      and owner_tenant_id = v_org
      and line_status = 'reserved';
  elsif v_to = 'paid' then
    update public.sales_partner_merchant_settlement_lines
    set line_status = 'paid_locked'
    where settlement_id = v_row.id
      and owner_tenant_id = v_org
      and line_status = 'reserved';
  end if;

  v_result := jsonb_build_object(
    'ok', true,
    'settlement_id', v_row.id,
    'status', v_row.status,
    'previous_status', v_prev,
    'external_reference', v_row.external_reference,
    'confirmed_at', v_row.confirmed_at,
    'money_transfer', false,
    'notice', 'Documents a payout the company already completed outside Aipify. Aipify does not transfer funds.',
    'idempotency_key', v_idem,
    'payload_hash', v_payload_hash
  );

  insert into public.sales_partner_merchant_settlement_idempotency (
    owner_tenant_id, program_id, operation, idempotency_key, payload_hash,
    settlement_id, result_jsonb, created_by_auth_user_id
  ) values (
    v_org, v_program, 'transition_settlement', v_idem, v_payload_hash,
    v_row.id, v_result, auth.uid()
  );

  perform public.record_trust_audit_event(
    v_org,
    'sales_partner_merchant_settlement_transition',
    'success',
    'sales_commission_center',
    coalesce(nullif(trim(coalesce(p_notes, '')), ''), 'settlement_transition'),
    'rpc',
    null,
    jsonb_build_object(
      'settlement_id', v_row.id,
      'previous_status', v_prev,
      'new_status', v_row.status,
      'external_reference', v_row.external_reference,
      'reason', coalesce(nullif(trim(coalesce(p_notes, '')), ''), v_to),
      'idempotency_key', v_idem,
      'payload_hash', v_payload_hash,
      'actor_auth_user_id', auth.uid(),
      'money_transfer', false
    )
  );

  return v_result;
end;
$function$;

revoke all on function public.list_sales_partner_merchant_conversion_events(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_commission_ledger(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_settlements(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_seller_overview(text, integer) from public, anon;
revoke all on function public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text) from public, anon;
revoke all on function public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text) from public, anon;
revoke all on function public._sp_merchant_conversion_settlement_eligible(uuid, uuid, uuid, uuid, text) from public, anon;

grant execute on function public.list_sales_partner_merchant_conversion_events(text, integer) to authenticated;
grant execute on function public.list_sales_partner_merchant_commission_ledger(text, integer) to authenticated;
grant execute on function public.list_sales_partner_merchant_settlements(text, integer) to authenticated;
grant execute on function public.list_sales_partner_merchant_seller_overview(text, integer) to authenticated;
grant execute on function public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text) to authenticated;
grant execute on function public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text) to authenticated;

grant execute on function public.list_sales_partner_merchant_conversion_events(text, integer) to service_role;
grant execute on function public.list_sales_partner_merchant_commission_ledger(text, integer) to service_role;
grant execute on function public.list_sales_partner_merchant_settlements(text, integer) to service_role;
grant execute on function public.list_sales_partner_merchant_seller_overview(text, integer) to service_role;
grant execute on function public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text) to service_role;
grant execute on function public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text) to service_role;

commit;
