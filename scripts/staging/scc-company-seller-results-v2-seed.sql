-- STAGING ONLY — do not run without exact owner YES naming this file + sha256.
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V2 synthetic fixtures
-- Covers: 50 sellers (pagination), multi-currency, orders≠invoices,
-- chargeback block, reserved line (not eligible), period-bounded events.
-- Marker: csr_v2_
-- NO Stripe · NO payouts · NO email · NO Production (qbcqoixhrvhnuwphefvw).

-- Operator MUST set the three UUIDs below before YES execution.
-- v_org / v_program must already exist on Staging (auedugihkduoaikfusqe).

begin;

do $$
declare
  v_org uuid := null;       -- REPLACE: Staging owner_tenant_id
  v_program uuid := null;   -- REPLACE: tenant_commercial program_id
  v_actor uuid := null;     -- REPLACE: Staging owner/admin auth.users id (unused in seed; E2E login)
  i integer;
  v_mid uuid;
  v_uid uuid;
  v_settlement uuid := 'c1000000-0000-4000-8000-000000000001'::uuid;
  v_line uuid := 'c2000000-0000-4000-8000-000000000001'::uuid;
  v_evt_rsv uuid := 'b0000000-0000-4000-8000-000000000005'::uuid;
begin
  if v_org is null or v_program is null or v_actor is null then
    raise exception 'csr_v2_seed_placeholders_required' using errcode = 'P0001';
  end if;
  if current_setting('app.settings.aipify_project_ref', true) = 'qbcqoixhrvhnuwphefvw' then
    raise exception 'csr_v2_seed_production_forbidden' using errcode = 'P0001';
  end if;

  for i in 1..50 loop
    v_mid := ('a0000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
    v_uid := ('d0000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
    insert into public.sales_partner_program_memberships (
      id, program_id, seller_user_id, role, status, created_at, updated_at
    ) values (
      v_mid, v_program, v_uid, 'seller', 'active', now(), now()
    )
    on conflict (id) do nothing;
  end loop;

  insert into public.sales_partner_merchant_conversion_events (
    id, program_id, owner_tenant_id, seller_membership_id,
    provider, provider_event_id, provider_order_id, event_kind,
    currency, net_eligible_minor, occurred_at, idempotency_key,
    commission_minor, status
  ) values
  (
    'b0000000-0000-4000-8000-000000000001'::uuid,
    v_program, v_org, 'a0000000-0000-4000-8000-000000000001'::uuid,
    'local_fixture', 'csr_v2_evt_ord_1', 'csr_v2_ord_ok_1', 'order_paid',
    'NOK', 10000, '2026-11-10T12:00:00+00'::timestamptz, 'csr_v2_idem_ord_1',
    1000, 'earned'
  ),
  (
    'b0000000-0000-4000-8000-000000000002'::uuid,
    v_program, v_org, 'a0000000-0000-4000-8000-000000000001'::uuid,
    'local_fixture', 'csr_v2_evt_inv_1', 'csr_v2_inv_ok_1', 'subscription_invoice_paid',
    'EUR', 5000, '2026-11-11T12:00:00+00'::timestamptz, 'csr_v2_idem_inv_1',
    500, 'earned'
  ),
  (
    'b0000000-0000-4000-8000-000000000003'::uuid,
    v_program, v_org, 'a0000000-0000-4000-8000-000000000002'::uuid,
    'local_fixture', 'csr_v2_evt_cb_pay', 'csr_v2_ord_cb_1', 'order_paid',
    'NOK', 2000, '2026-11-12T12:00:00+00'::timestamptz, 'csr_v2_idem_cb_pay',
    200, 'earned'
  ),
  (
    'b0000000-0000-4000-8000-000000000004'::uuid,
    v_program, v_org, 'a0000000-0000-4000-8000-000000000002'::uuid,
    'local_fixture', 'csr_v2_evt_cb_adj', 'csr_v2_ord_cb_1', 'chargeback',
    'NOK', 2000, '2026-11-13T12:00:00+00'::timestamptz, 'csr_v2_idem_cb_adj',
    0, 'reversed'
  ),
  (
    v_evt_rsv,
    v_program, v_org, 'a0000000-0000-4000-8000-000000000003'::uuid,
    'local_fixture', 'csr_v2_evt_rsv', 'csr_v2_ord_rsv_1', 'order_paid',
    'NOK', 3000, '2026-11-14T12:00:00+00'::timestamptz, 'csr_v2_idem_rsv',
    300, 'earned'
  )
  on conflict (owner_tenant_id, program_id, idempotency_key) do nothing;

  insert into public.sales_partner_merchant_settlements (
    id, program_id, owner_tenant_id, seller_membership_id,
    currency, amount_minor, status, created_at, confirmed_at
  ) values (
    v_settlement, v_program, v_org,
    'a0000000-0000-4000-8000-000000000003'::uuid,
    'NOK', 300, 'paid', now(), now()
  )
  on conflict (id) do nothing;

  insert into public.sales_partner_merchant_settlement_lines (
    id, settlement_id, owner_tenant_id, program_id, conversion_event_id,
    commission_minor, currency, line_status, reserved_at, created_at
  ) values (
    v_line, v_settlement, v_org, v_program, v_evt_rsv,
    300, 'NOK', 'reserved', now(), now()
  )
  on conflict (id) do nothing;
end $$;

commit;
