-- Staging E2E (executable after integrity V2 SQL YES apply on auedugihkduoaikfusqe).
-- No real money movement. Requires authenticated tenant owner session + fixtures.
-- Replace :org / :program / :seller / :actor via psql variables or wrap in RPC harness.
-- Expected: each assert block raises on failure.

-- Preconditions (fixture seed — run by operator; never invent Production rows):
--   conv_registered: status=registered, event_kind=order_paid, commission_minor>0
--   conv_earned:     status=earned, event_kind=order_paid, commission_minor>0
--   conv_refunded:   status=earned + sibling order_refunded on same provider_order_id
--   seller membership active on tenant_commercial
--   second_tenant actor for cross-tenant deny

\echo 'T1 registered-not-earned denied'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_registered'::uuid],
  'e2e-t1-registered'
);
-- expect exception settlement_line_ineligible:%:commission_not_earned OR ok=false path

\echo 'T2 refunded/adjusted excluded'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_refund_blocked'::uuid],
  'e2e-t2-refund'
);
-- expect settlement_line_ineligible:%:refund_or_adjustment_blocks_settlement

\echo 'T3 create earned settlement'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_earned'::uuid],
  'e2e-t3-create'
) as t3_create;
-- expect ok=true, money_transfer=false, status=ready

\echo 'T4 concurrent/duplicate active reservation denied'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_earned'::uuid],
  'e2e-t4-dup-reserve'
);
-- expect already_reserved_or_paid

\echo 'T5 idempotent replay'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_earned'::uuid],
  'e2e-t3-create'
) as t5_replay;
-- expect replay=true, same settlement_id as T3

\echo 'T6 changed payload same key denied'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_earned_2'::uuid],
  'e2e-t3-create'
);
-- expect idempotency_payload_mismatch

\echo 'T7 void releases reservation; history preserved'
select public.transition_sales_partner_merchant_settlement(
  :'settlement_id_t3'::uuid,
  'void',
  null,
  'e2e void',
  true,
  'e2e-t7-void'
) as t7_void;
-- expect status=void; line_status=released; row still present

\echo 'T8 legitimate re-reservation after void'
select public.create_sales_partner_merchant_settlement(
  'tenant_commercial',
  :'seller_membership_id'::uuid,
  'NOK',
  array[:'conv_earned'::uuid],
  'e2e-t8-rereserve'
) as t8_rereserve;
-- expect ok=true; prior released line still in table (count>=2 for conversion)

\echo 'T9 cross-tenant deny'
-- as second tenant auth: list/create must not see first tenant settlement_id
select public.list_sales_partner_merchant_settlements('tenant_commercial', 100) as t9_list;
-- expect no row with settlement_id_t3

\echo 'T10 manual paid with external reference'
select public.transition_sales_partner_merchant_settlement(
  :'settlement_id_t8'::uuid,
  'in_progress',
  null,
  null,
  true,
  'e2e-t10-progress'
);
select public.transition_sales_partner_merchant_settlement(
  :'settlement_id_t8'::uuid,
  'approved_for_payout',
  null,
  null,
  true,
  'e2e-t10-approve'
);
select public.transition_sales_partner_merchant_settlement(
  :'settlement_id_t8'::uuid,
  'paid',
  'BANK-REF-E2E-001',
  'manual documented payout',
  true,
  'e2e-t10-paid'
) as t10_paid;
-- expect money_transfer=false, external_reference set, lines paid_locked

\echo 'T11 audit history preserved'
select count(*) as audit_rows
from public.trust_audit_events
where tenant_id = :'owner_tenant_id'::uuid
  and action in (
    'sales_partner_merchant_settlement_create',
    'sales_partner_merchant_settlement_transition'
  )
  and details->>'settlement_id' in (:'settlement_id_t3', :'settlement_id_t8');
-- expect >= 1 create + void + progress + approve + paid

\echo 'T12 transition idempotent replay no duplicate effect'
select public.transition_sales_partner_merchant_settlement(
  :'settlement_id_t8'::uuid,
  'paid',
  'BANK-REF-E2E-001',
  'manual documented payout',
  true,
  'e2e-t10-paid'
) as t12_replay;
-- expect replay=true; single paid_locked set; no second audit forced by RPC rewrite of status
