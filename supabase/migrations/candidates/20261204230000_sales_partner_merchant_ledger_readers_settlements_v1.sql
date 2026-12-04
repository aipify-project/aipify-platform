-- REJECTED by project management (financial integrity) — DO NOT APPLY.
-- Superseded by:
--   20261204234500_sales_partner_merchant_ledger_settlements_integrity_v2.sql
-- Rejected SHA256: b7fd39a51d671f38334eed0b05ff744bf6b6614b47558ea2e6f5b3e6aa597a55
--
-- Original intent (readers + settlement writers) retained only for history.
-- Depends: Y2 operational core + Y8 writers helpers
--   (_sp_branding_resolve_organization, _sp_branding_assert_write_actor,
--    _sp_merchant_resolve_tenant_commercial_program).
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT touch Growth Partners / CSP. Does NOT send email or Stripe.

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
end;
$dep$;

-- Extend settlement status vocabulary (additive; keep legacy recorded/confirmed/void).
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

-- Optional line reservation table (append-only links; no physical delete).
create table if not exists public.sales_partner_merchant_settlement_lines (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.sales_partner_merchant_settlements(id),
  owner_tenant_id uuid not null,
  program_id uuid not null,
  conversion_event_id uuid not null references public.sales_partner_merchant_conversion_events(id),
  commission_minor bigint not null,
  currency text not null,
  created_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, conversion_event_id)
);

revoke all on table public.sales_partner_merchant_settlement_lines from public, anon, authenticated;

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

-- Commission ledger projection from conversion events (payment / earn / adjust statuses).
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
          when e.event_kind in ('order_refunded', 'order_cancelled') then 'refunded'
          when e.event_kind = 'order_partial_refund' then 'partially_refunded'
          when e.event_kind = 'order_paid' then 'payment_confirmed'
          else 'registered'
        end,
        'earning_status', e.status,
        'seller_membership_id', e.seller_membership_id,
        'occurred_at', e.occurred_at,
        'rule_snapshot', e.commission_rule_snapshot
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

-- Seller personal overview (own membership rows only).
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

-- Create settlement draft (reserves conversion lines atomically; no bank transfer).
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
  v_row public.sales_partner_merchant_conversion_events%rowtype;
  v_replay record;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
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

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  -- Idempotent replay: same tenant + note key returns prior settlement.
  select s.id, s.amount_minor, s.status, s.currency
    into v_replay
  from public.sales_partner_merchant_settlements s
  where s.owner_tenant_id = v_org
    and s.program_id = v_program
    and s.notes = left('idempotency:' || trim(p_idempotency_key), 200)
  order by s.created_at asc
  limit 1;

  if found then
    return jsonb_build_object(
      'ok', true,
      'settlement_id', v_replay.id,
      'amount_minor', coalesce(v_replay.amount_minor, 0),
      'currency', v_replay.currency,
      'status', v_replay.status,
      'idempotency_key', trim(p_idempotency_key),
      'replay', true,
      'money_transfer', false
    );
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
    left('idempotency:' || trim(p_idempotency_key), 200), auth.uid()
  )
  returning id into v_settlement_id;

  foreach v_event_id in array p_conversion_event_ids loop
    select * into v_row
    from public.sales_partner_merchant_conversion_events e
    where e.id = v_event_id
      and e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.seller_membership_id = p_seller_membership_id
      and e.currency = v_currency
    for update;

    if not found then
      raise exception 'conversion_not_found:%', v_event_id using errcode = 'P0001';
    end if;
    if coalesce(v_row.commission_minor, 0) <= 0 then
      raise exception 'commission_not_positive:%', v_event_id using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.sales_partner_merchant_settlement_lines l
      where l.owner_tenant_id = v_org
        and l.program_id = v_program
        and l.conversion_event_id = v_event_id
    ) then
      raise exception 'already_reserved:%', v_event_id using errcode = 'P0001';
    end if;

    insert into public.sales_partner_merchant_settlement_lines (
      settlement_id, owner_tenant_id, program_id, conversion_event_id, commission_minor, currency
    ) values (
      v_settlement_id, v_org, v_program, v_event_id, v_row.commission_minor, v_currency
    );
    v_total := v_total + v_row.commission_minor;
  end loop;

  update public.sales_partner_merchant_settlements
  set amount_minor = v_total
  where id = v_settlement_id
    and owner_tenant_id = v_org;

  return jsonb_build_object(
    'ok', true,
    'settlement_id', v_settlement_id,
    'amount_minor', v_total,
    'currency', v_currency,
    'status', 'ready',
    'idempotency_key', trim(p_idempotency_key),
    'money_transfer', false
  );
end;
$function$;

-- Documented manual payout confirmation only — Aipify never transfers funds.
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
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_confirmation is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_to := trim(coalesce(p_to_status, ''));
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_merchant_settlements s
  where s.id = p_settlement_id
    and s.owner_tenant_id = v_org
    and s.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'settlement_not_found');
  end if;

  -- Allowed transitions (no free jumps).
  if v_row.status in ('ready', 'recorded') and v_to = 'in_progress' then
    v_allowed := true;
  elsif v_row.status = 'in_progress' and v_to in ('approved_for_payout', 'on_hold', 'missing_payout_info') then
    v_allowed := true;
  elsif v_row.status = 'approved_for_payout' and v_to in ('paid', 'payout_exception', 'on_hold') then
    v_allowed := true;
  elsif v_row.status in ('on_hold', 'missing_payout_info', 'payout_exception') and v_to in ('in_progress', 'approved_for_payout') then
    v_allowed := true;
  elsif v_row.status in ('ready', 'in_progress') and v_to = 'void' then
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

  return jsonb_build_object(
    'ok', true,
    'settlement_id', v_row.id,
    'status', v_row.status,
    'external_reference', v_row.external_reference,
    'confirmed_at', v_row.confirmed_at,
    'money_transfer', false,
    'notice', 'Documents a payout the company already completed outside Aipify. Aipify does not transfer funds.',
    'idempotency_key', trim(p_idempotency_key)
  );
end;
$function$;

revoke all on function public.list_sales_partner_merchant_conversion_events(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_commission_ledger(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_settlements(text, integer) from public, anon;
revoke all on function public.list_sales_partner_merchant_seller_overview(text, integer) from public, anon;
revoke all on function public.create_sales_partner_merchant_settlement(text, uuid, text, uuid[], text) from public, anon;
revoke all on function public.transition_sales_partner_merchant_settlement(uuid, text, text, text, boolean, text) from public, anon;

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
