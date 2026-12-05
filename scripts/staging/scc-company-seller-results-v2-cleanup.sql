-- STAGING ONLY — run after test under exact owner YES (this file + sha256).
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V2 fixture cleanup.
-- Deletes only csr_v2_ marked synthetic rows + deterministic fixture UUIDs.
-- Preserves ledger/settlement history outside this marker set.
-- NO Production.

begin;

delete from public.sales_partner_merchant_settlement_lines
where id = 'c2000000-0000-4000-8000-000000000001'::uuid
   or conversion_event_id in (
     select id from public.sales_partner_merchant_conversion_events
     where idempotency_key like 'csr_v2_%'
        or provider_order_id like 'csr_v2_%'
   );

delete from public.sales_partner_merchant_settlements
where id = 'c1000000-0000-4000-8000-000000000001'::uuid
   or (
     seller_membership_id >= 'a0000000-0000-4000-8000-000000000001'::uuid
     and seller_membership_id <= 'a0000000-0000-4000-8000-000000000050'::uuid
     and amount_minor = 300
     and currency = 'NOK'
     and status = 'paid'
   );

delete from public.sales_partner_merchant_conversion_events
where idempotency_key like 'csr_v2_%'
   or provider_order_id like 'csr_v2_%'
   or id between 'b0000000-0000-4000-8000-000000000001'::uuid
              and 'b0000000-0000-4000-8000-000000000005'::uuid;

delete from public.sales_partner_program_memberships
where id between 'a0000000-0000-4000-8000-000000000001'::uuid
            and 'a0000000-0000-4000-8000-000000000050'::uuid
  and seller_user_id between 'd0000000-0000-4000-8000-000000000001'::uuid
                         and 'd0000000-0000-4000-8000-000000000050'::uuid;

commit;
