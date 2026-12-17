-- DISPOSABLE Staging harness — percent commission calculated amounts.
-- Project: auedugihkduoaikfusqe ONLY. Never Production. Never real charge/payout.
-- Token: YES_STAGING_CSP_PERCENT_COMMISSION_SETTLEMENT_VERIFY_V4
-- Depends: csp_percent_commission_settlement_activate_v4 applied on Staging.
--
-- Asserts exact ledger/settlement amounts for percent of net_ex_vat_after_discount.
-- Also covers variant fixed, missing-net fail-closed, versioned rate preservation,
-- monthly second-payment, annual first-payment, renewal no-earn, refund reversal.

create or replace function public._csp_percent_commission_settlement_staging_verify_v4()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_results jsonb := '[]'::jsonb;
  v_admin uuid := gen_random_uuid();
  v_partner_auth uuid := gen_random_uuid();
  v_org uuid := gen_random_uuid();
  v_org_ann uuid := gen_random_uuid();
  v_org_fix uuid := gen_random_uuid();
  v_org_miss uuid := gen_random_uuid();
  v_org_disc uuid := gen_random_uuid();
  v_partner uuid;
  v_link uuid;
  v_link_ann uuid;
  v_link_fix uuid;
  v_link_miss uuid;
  v_link_disc uuid;
  v_prod uuid;
  v_rate_id uuid;
  v_rate_id_v2 uuid;
  v_fixed_rate_id uuid;
  v_sale_id uuid;
  v_sale_ann uuid;
  v_sale_disc uuid;
  v_settlement_id uuid;
  v_sale jsonb;
  v_ok boolean;
  v_ledger_amt numeric(12, 2);
  v_snap numeric(12, 2);
  v_pwd text := extensions.crypt('csp-pct-v4-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_code text := 'pct4' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_suffix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_expected numeric(12, 2) := 100.00; -- 10% of 1000.00
  v_expected_disc numeric(12, 2) := 90.00; -- 10% of 900.00
  v_expected_fixed numeric(12, 2) := 250.00;
begin
  if to_regclass('public.csp_variant_commission_rate_versions') is null then
    return jsonb_build_object('ok', false, 'error', 'variant_commission_table_missing');
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'csp_qualified_sales'
      and column_name = 'snapshot_variant_rate_version_id'
  ) then
    return jsonb_build_object('ok', false, 'error', 'percent_settlement_activate_v4_not_applied');
  end if;

  insert into public.csp_sales_products (product_key, fixed_commission_amount, currency, published)
  values ('pct4_prod_' || v_suffix, 0, 'NOK', false)
  returning id into v_prod;

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label, sort_order, active
  ) values (
    'pct4_prod_' || v_suffix, 'starter', 'Starter', 'Starter', 10, true
  )
  on conflict (product_key, variant_key) do nothing;

  -- Version 1: 10% effective yesterday (one-time earn after 2nd monthly / 1st annual)
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'month', 'percent', null, 10.0000, 'NOK',
    'net_ex_vat_after_discount', true, now() - interval '2 days',
    'second_distinct_paid_period'
  )
  returning id into v_rate_id;

  -- Annual percent rule (first confirmed — terms-driven, not interval hardcode)
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'year', 'percent', null, 10.0000, 'NOK',
    'net_ex_vat_after_discount', true, now() - interval '2 days',
    'first_confirmed_payment'
  );

  -- Variant fixed rule for alternate path
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'one_time', 'fixed', 250.00, null, 'NOK',
    null, true, now() - interval '2 days',
    'first_confirmed_payment'
  )
  returning id into v_fixed_rate_id;

  -- Later percent version (15%) — must NOT affect sales already snapshotted at 10%
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, supersedes_id, earning_trigger
  ) values (
    v_prod, 'starter', 'month', 'percent', null, 15.0000, 'NOK',
    'net_ex_vat_after_discount', true, now() + interval '30 days', v_rate_id,
    'second_distinct_paid_period'
  )
  returning id into v_rate_id_v2;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (v_inst, v_admin, 'authenticated', 'authenticated',
     'csp-pct-v4-admin-' || v_admin::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_partner_auth, 'authenticated', 'authenticated',
     'csp-pct-v4-partner-' || v_partner_auth::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

  insert into public.platform_admins (auth_user_id, role) values (v_admin, 'platform_support');

  insert into public.csp_partner_profiles (auth_user_id, display_name, country, status)
  values (v_partner_auth, 'PCT V4 Fixture Partner', 'NO', 'active')
  returning id into v_partner;

  insert into public.customers (id) values (v_org), (v_org_ann), (v_org_fix), (v_org_miss), (v_org_disc);
  insert into public.organizations (id, name, slug)
  values
    (v_org, 'PCT V4 Org Monthly', 'csp-pct-v4-m-' || v_suffix),
    (v_org_ann, 'PCT V4 Org Annual', 'csp-pct-v4-a-' || v_suffix),
    (v_org_fix, 'PCT V4 Org Fixed', 'csp-pct-v4-f-' || v_suffix),
    (v_org_miss, 'PCT V4 Org Missing Net', 'csp-pct-v4-n-' || v_suffix),
    (v_org_disc, 'PCT V4 Org Discount', 'csp-pct-v4-d-' || v_suffix);

  insert into public.csp_attribution_links (partner_id, code, channel_origin, active)
  values
    (v_partner, v_code, 'referral_link', true),
    (v_partner, v_code || 'a', 'referral_link', true),
    (v_partner, v_code || 'f', 'referral_link', true),
    (v_partner, v_code || 'n', 'referral_link', true),
    (v_partner, v_code || 'd', 'referral_link', true);

  select id into v_link from public.csp_attribution_links where code = v_code;
  select id into v_link_ann from public.csp_attribution_links where code = v_code || 'a';
  select id into v_link_fix from public.csp_attribution_links where code = v_code || 'f';
  select id into v_link_miss from public.csp_attribution_links where code = v_code || 'n';
  select id into v_link_disc from public.csp_attribution_links where code = v_code || 'd';

  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  ) values
    (v_link, v_partner, v_org, now(), now(), now() + interval '90 days'),
    (v_link_ann, v_partner, v_org_ann, now(), now(), now() + interval '90 days'),
    (v_link_fix, v_partner, v_org_fix, now(), now(), now() + interval '90 days'),
    (v_link_miss, v_partner, v_org_miss, now(), now(), now() + interval '90 days'),
    (v_link_disc, v_partner, v_org_disc, now(), now(), now() + interval '90 days');

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- Percent monthly period 1 — snapshot 100.00, awaiting second payment
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-m1-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 1,
    'netExVatAfterDiscount', 1000.00
  ));
  select id, snapshot_amount into v_sale_id, v_snap
  from public.csp_qualified_sales
  where partner_id = v_partner and customer_org_id = v_org and product_id = v_prod;
  v_ok := coalesce(v_sale->>'outcome', '') = 'awaiting_second_payment'
    and v_snap = v_expected
    and coalesce(v_sale->>'snapshot_model', '') = 'percent'
    and exists (
      select 1 from public.csp_qualified_sales
      where id = v_sale_id
        and snapshot_variant_rate_version_id = v_rate_id
        and snapshot_rate_pct = 10
        and snapshot_net_ex_vat = 1000.00
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_monthly_first_snapshot_amount',
    'ok', v_ok,
    'expected', v_expected,
    'snapshot', v_snap,
    'r', v_sale
  ));

  -- Period 2 — earned + ledger amount exactly 100.00
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-m2-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 2,
    'netExVatAfterDiscount', 1000.00
  ));
  select amount into v_ledger_amt
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_id and entry_type = 'earned';
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and v_ledger_amt = v_expected;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_monthly_second_earned_ledger_amount',
    'ok', v_ok,
    'expected', v_expected,
    'ledger', v_ledger_amt,
    'r', v_sale
  ));

  -- Renewal — no new commission (one-time earn policy)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-m3-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 3,
    'netExVatAfterDiscount', 1000.00
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'renewal_no_commission'
    and (
      select count(*) = 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_id and entry_type = 'earned'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_renewal_no_recurring_commission', 'ok', v_ok, 'r', v_sale
  ));

  -- Settlement open → approved → closed → paid with exact total
  insert into public.csp_monthly_settlements (partner_id, period_month, status, total_amount, currency)
  values (v_partner, to_char(timezone('Europe/Oslo', now()), 'YYYY-MM'), 'open', 0, 'NOK')
  on conflict (partner_id, period_month) do update
    set status = 'open', total_amount = 0
  returning id into v_settlement_id;

  insert into public.csp_settlement_lines (settlement_id, qualified_sale_id, amount, currency)
  values (v_settlement_id, v_sale_id, v_expected, 'NOK');

  update public.csp_monthly_settlements
  set total_amount = v_expected, status = 'approved'
  where id = v_settlement_id;

  v_ok := exists (
    select 1 from public.csp_monthly_settlements
    where id = v_settlement_id and status = 'approved' and total_amount = v_expected
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_settlement_approved_amount',
    'ok', v_ok,
    'settlement_id', v_settlement_id,
    'total', v_expected
  ));

  update public.csp_monthly_settlements
  set status = 'closed', closed_at = now()
  where id = v_settlement_id;

  update public.csp_qualified_sales
  set status = 'queued_for_payout'
  where id = v_sale_id;

  update public.csp_monthly_settlements
  set status = 'paid'
  where id = v_settlement_id;

  update public.csp_qualified_sales
  set status = 'paid'
  where id = v_sale_id;

  v_ok := exists (
    select 1 from public.csp_monthly_settlements s
    join public.csp_settlement_lines l on l.settlement_id = s.id
    where s.id = v_settlement_id
      and s.status = 'paid'
      and s.total_amount = v_expected
      and l.amount = v_expected
      and l.qualified_sale_id = v_sale_id
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_settlement_paid_payout_registration_amount',
    'ok', v_ok,
    'note', 'synthetic payout registration only — no real transfer'
  ));

  -- Annual first payment qualifies at earn_at=1 with calculated amount
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-a1-' || v_org_ann::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_ann,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'annual',
    'periodOrdinal', 1,
    'netExVatAfterDiscount', 1000.00
  ));
  select id into v_sale_ann from public.csp_qualified_sales
  where customer_org_id = v_org_ann and product_id = v_prod;
  select amount into v_ledger_amt
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_ann and entry_type = 'earned';
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and v_ledger_amt = v_expected
    and coalesce(v_sale->>'billing_interval', '') = 'annual';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_annual_first_earned_amount',
    'ok', v_ok,
    'ledger', v_ledger_amt,
    'r', v_sale
  ));

  -- Discounted net → 10% of 900 = 90.00
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-d1-' || v_org_disc::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_disc,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'annual',
    'periodOrdinal', 1,
    'netExVatAfterDiscount', 900.00
  ));
  select id, snapshot_amount into v_sale_disc, v_snap
  from public.csp_qualified_sales
  where customer_org_id = v_org_disc and product_id = v_prod;
  select amount into v_ledger_amt
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_disc and entry_type = 'earned';
  v_ok := v_snap = v_expected_disc and v_ledger_amt = v_expected_disc;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_discount_net_basis_amount',
    'ok', v_ok,
    'expected', v_expected_disc,
    'snapshot', v_snap,
    'ledger', v_ledger_amt
  ));

  -- Missing net for percent — fail closed
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-miss-' || v_org_miss::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_miss,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 1
  ));
  v_ok := coalesce((v_sale->>'found')::boolean, true) is false
    and coalesce(v_sale->>'error', '') = 'missing_net_ex_vat_basis';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_missing_net_fail_closed', 'ok', v_ok, 'r', v_sale
  ));

  -- Variant fixed one_time — amount 250.00 (not percent)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-fix1-' || v_org_fix::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_fix,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'one_time',
    'periodOrdinal', 1
  ));
  select snapshot_amount into v_snap
  from public.csp_qualified_sales
  where customer_org_id = v_org_fix and product_id = v_prod;
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and v_snap = v_expected_fixed
    and coalesce(v_sale->>'snapshot_model', '') = 'fixed'
    and exists (
      select 1 from public.csp_commission_ledger l
      join public.csp_qualified_sales q on q.id = l.qualified_sale_id
      where q.customer_org_id = v_org_fix
        and l.entry_type = 'earned'
        and l.amount = v_expected_fixed
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'variant_fixed_one_time_earned_amount',
    'ok', v_ok,
    'expected', v_expected_fixed,
    'snapshot', v_snap,
    'r', v_sale
  ));

  -- Historical percent snapshot preserved after future rate version exists
  v_ok := exists (
    select 1 from public.csp_qualified_sales
    where id = v_sale_id
      and snapshot_amount = v_expected
      and snapshot_rate_pct = 10
      and snapshot_variant_rate_version_id = v_rate_id
  )
  and exists (
    select 1 from public.csp_variant_commission_rate_versions
    where id = v_rate_id_v2 and rate_pct = 15
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_versioned_rate_snapshot_preserved', 'ok', v_ok
  ));

  -- Refund reversal on annual percent sale — ledger reversal = -100.00
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-a1-refund-' || v_org_ann::text,
    'eventType', 'refund',
    'customerOrgId', v_org_ann,
    'productKey', 'pct4_prod_' || v_suffix,
    'periodOrdinal', 1,
    'billingInterval', 'annual'
  ));
  select amount into v_ledger_amt
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_ann and entry_type = 'reversal';
  v_ok := coalesce(v_sale->>'outcome', '') = 'reversed'
    and v_ledger_amt = -v_expected;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_refund_reversal_amount',
    'ok', v_ok,
    'reversal', v_ledger_amt,
    'r', v_sale
  ));

  -- Duplicate event on already-processed refund id path uses unique event ids —
  -- re-fire the monthly period2 event id to assert duplicate protection still holds.
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'pct4-m2-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'pct4_prod_' || v_suffix,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 2,
    'netExVatAfterDiscount', 1000.00
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'duplicate_event';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_duplicate_payment_event', 'ok', v_ok, 'r', v_sale
  ));

  -- Cleanup disposable product flags (ledger/settlements/history retained; do not rename key — FK variants)
  update public.csp_product_variants
  set active = false
  where product_key = 'pct4_prod_' || v_suffix;
  update public.csp_sales_products
  set published = false,
      publish_sale = false,
      publish_app = false,
      master_active = false
  where id = v_prod;

  return jsonb_build_object(
    'ok', (select bool_and(coalesce((e->>'ok')::boolean, false)) from jsonb_array_elements(v_results) e),
    'passed', (select count(*) from jsonb_array_elements(v_results) e where coalesce((e->>'ok')::boolean, false)),
    'failed', (select count(*) from jsonb_array_elements(v_results) e where not coalesce((e->>'ok')::boolean, false)),
    'results', v_results,
    'sale_id', v_sale_id,
    'settlement_id', v_settlement_id,
    'partner_id', v_partner,
    'expected_percent_amount', v_expected,
    'real_charge', false,
    'real_payout', false
  );
end;
$$;

revoke all on function public._csp_percent_commission_settlement_staging_verify_v4()
  from public, anon, authenticated;
grant execute on function public._csp_percent_commission_settlement_staging_verify_v4()
  to service_role;
