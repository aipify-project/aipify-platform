-- DISPOSABLE Staging harness — sale → ledger → settlement → payout prep.
-- Project: auedugihkduoaikfusqe ONLY. Never Production. Never real charge/payout.
-- Token: YES_STAGING_CSP_SALE_SETTLEMENT_VERIFY_V3
--
-- Persists synthetic Core rows and asserts:
--   fixed commission snapshot · period1 not earned · period2 earned + ledger
--   duplicate event · renewal no new commission · refund + chargeback reversal
--   settlement open → approved → closed → paid (synthetic payout reference)
--   zero-rate product path · unconfigured rate fail-closed
--   historical rate version preserved · partner financial stats
-- Cleanup: terminate fixtures; append-only ledger/audit/settlements retained.

create or replace function public._csp_sale_settlement_staging_verify_v3()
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
  v_org_refund uuid := gen_random_uuid();
  v_org_cb uuid := gen_random_uuid();
  v_org_zero uuid := gen_random_uuid();
  v_org_unconf uuid := gen_random_uuid();
  v_org_annual uuid := gen_random_uuid();
  v_partner uuid;
  v_link uuid;
  v_link_refund uuid;
  v_link_cb uuid;
  v_link_zero uuid;
  v_link_unconf uuid;
  v_link_annual uuid;
  v_prod uuid;
  v_zero_prod uuid;
  v_unconf_prod uuid;
  v_rate_id uuid;
  v_zero_rate_id uuid;
  v_sale_id uuid;
  v_sale_refund uuid;
  v_sale_cb uuid;
  v_settlement_id uuid;
  v_sale jsonb;
  v_r jsonb;
  v_overview jsonb;
  v_status text;
  v_ok boolean;
  v_ledger_count int;
  v_snapshot numeric;
  v_pwd text := extensions.crypt('csp-ss-v3-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_code text := 'ssv3' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_suffix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
begin
  select id into v_prod from public.csp_sales_products where product_key = 'kompis_web' limit 1;
  if v_prod is null then
    return jsonb_build_object('ok', false, 'error', 'kompis_web_missing');
  end if;

  -- Ensure a rate version exists for snapshot (historical preservation)
  insert into public.csp_commission_rate_versions (product_id, amount, currency, effective_from)
  values (v_prod, 500.00, 'NOK', now() - interval '30 days')
  on conflict (product_id, effective_from) do nothing;

  select id, amount into v_rate_id, v_snapshot
  from public.csp_commission_rate_versions
  where product_id = v_prod and effective_from <= now()
  order by effective_from desc
  limit 1;

  if v_rate_id is null then
    return jsonb_build_object('ok', false, 'error', 'no_commission_rate_for_kompis_web');
  end if;

  -- Disposable zero-rate product (one-time fixed zero)
  insert into public.csp_sales_products (product_key, fixed_commission_amount, currency, published)
  values ('ssv3_zero_' || v_suffix, 0, 'NOK', false)
  returning id into v_zero_prod;
  insert into public.csp_commission_rate_versions (product_id, amount, currency, effective_from)
  values (v_zero_prod, 0.00, 'NOK', now() - interval '1 day')
  returning id into v_zero_rate_id;

  -- Disposable product with NO rate (unconfigured)
  insert into public.csp_sales_products (product_key, fixed_commission_amount, currency, published)
  values ('ssv3_unconf_' || v_suffix, 100, 'NOK', false)
  returning id into v_unconf_prod;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (v_inst, v_admin, 'authenticated', 'authenticated',
     'csp-ss-v3-admin-' || v_admin::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_partner_auth, 'authenticated', 'authenticated',
     'csp-ss-v3-partner-' || v_partner_auth::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

  insert into public.platform_admins (auth_user_id, role) values (v_admin, 'platform_support');

  insert into public.csp_partner_profiles (auth_user_id, display_name, country, status)
  values (v_partner_auth, 'SS V3 Fixture Partner', 'NO', 'active')
  returning id into v_partner;

  insert into public.customers (id) values (v_org), (v_org_refund), (v_org_cb), (v_org_zero);
  insert into public.organizations (id, name, slug)
  values
    (v_org, 'SS V3 Org Monthly', 'csp-ss-v3-m-' || v_suffix),
    (v_org_refund, 'SS V3 Org Refund', 'csp-ss-v3-r-' || v_suffix),
    (v_org_cb, 'SS V3 Org Chargeback', 'csp-ss-v3-c-' || v_suffix),
    (v_org_zero, 'SS V3 Org Zero', 'csp-ss-v3-z-' || v_suffix);

  insert into public.csp_attribution_links (partner_id, code, channel_origin, active)
  values
    (v_partner, v_code, 'referral_link', true),
    (v_partner, v_code || 'r', 'referral_link', true),
    (v_partner, v_code || 'c', 'referral_link', true),
    (v_partner, v_code || 'z', 'referral_link', true);

  select id into v_link from public.csp_attribution_links where code = v_code;
  select id into v_link_refund from public.csp_attribution_links where code = v_code || 'r';
  select id into v_link_cb from public.csp_attribution_links where code = v_code || 'c';
  select id into v_link_zero from public.csp_attribution_links where code = v_code || 'z';

  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  ) values
    (v_link, v_partner, v_org, now(), now(), now() + interval '90 days'),
    (v_link_refund, v_partner, v_org_refund, now(), now(), now() + interval '90 days'),
    (v_link_cb, v_partner, v_org_cb, now(), now(), now() + interval '90 days'),
    (v_link_zero, v_partner, v_org_zero, now(), now(), now() + interval '90 days');

  -- service_role payment events
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- Period 1 — first payment qualification (awaiting second for monthly)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-p1-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'kompis_web',
    'periodOrdinal', 1
  ));
  select id, status into v_sale_id, v_status
  from public.csp_qualified_sales
  where partner_id = v_partner and customer_org_id = v_org and product_id = v_prod;
  v_ok := v_sale_id is not null
    and v_status is distinct from 'earned'
    and coalesce(v_sale->>'outcome', '') = 'awaiting_second_payment'
    and exists (
      select 1 from public.csp_qualified_sales
      where id = v_sale_id
        and snapshot_amount is not null
        and snapshot_rate_version_id is not null
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'fixed_first_payment_awaiting', 'ok', v_ok, 'status', v_status, 'r', v_sale
  ));

  -- Period 2 — second payment → earned + ledger (monthly subscription qualification)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-p2-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  select status into v_status from public.csp_qualified_sales where id = v_sale_id;
  select count(*) into v_ledger_count
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_id and entry_type = 'earned';
  v_ok := v_status = 'earned' and v_ledger_count = 1 and coalesce(v_sale->>'outcome', '') = 'earned';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'fixed_second_payment_earned_ledger', 'ok', v_ok, 'status', v_status,
    'ledger', v_ledger_count, 'r', v_sale
  ));

  -- Duplicate payment event
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-p2-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'duplicate_event'
    and (
      select count(*) = 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_id and entry_type = 'earned'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'duplicate_payment_event', 'ok', v_ok, 'r', v_sale
  ));

  -- Renewal period 3 — one-time commission (no recurring new earn)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-p3-' || v_org::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org,
    'productKey', 'kompis_web',
    'periodOrdinal', 3
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'renewal_no_commission'
    and (
      select count(*) = 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_id and entry_type = 'earned'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'one_time_commission_renewal_no_new', 'ok', v_ok, 'r', v_sale
  ));

  -- Settlement + payout preparation (no real bank transfer)
  insert into public.csp_monthly_settlements (partner_id, period_month, status, total_amount, currency)
  values (
    v_partner,
    to_char(now() at time zone 'Europe/Oslo', 'YYYY-MM'),
    'open',
    (select snapshot_amount from public.csp_qualified_sales where id = v_sale_id),
    'NOK'
  )
  returning id into v_settlement_id;

  insert into public.csp_settlement_lines (settlement_id, qualified_sale_id, amount, currency)
  values (
    v_settlement_id, v_sale_id,
    (select snapshot_amount from public.csp_qualified_sales where id = v_sale_id),
    'NOK'
  );

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  v_r := public.csp_transition_settlement(v_settlement_id, 'approved', null, null, null);
  v_ok := coalesce((v_r->>'found')::boolean, false)
    and exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'approved')
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_id and status = 'approved_for_payout');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'settlement_approved', 'ok', v_ok, 'r', v_r
  ));

  v_r := public.csp_transition_settlement(v_settlement_id, 'closed', null, null, null);
  v_ok := exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'closed')
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_id and status = 'queued_for_payout');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'settlement_closed_payout_prep', 'ok', v_ok, 'r', v_r
  ));

  -- Authorized payout recording (synthetic reference — not a real transfer)
  v_r := public.csp_transition_settlement(
    v_settlement_id, 'paid', 'staging_synthetic_payout_record',
    now(), 'STAGING-SYNTH-PAYOUT-SSV3'
  );
  v_ok := exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'paid')
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_id and status = 'paid')
    and exists (
      select 1 from public.csp_commission_ledger
      where settlement_id = v_settlement_id and entry_type = 'payout'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'authorized_payout_recording', 'ok', v_ok, 'r', v_r
  ));

  -- Refund path
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);

  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-ref-1-' || v_org_refund::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_refund,
    'productKey', 'kompis_web',
    'periodOrdinal', 1
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-ref-2-' || v_org_refund::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_refund,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  select id into v_sale_refund
  from public.csp_qualified_sales
  where partner_id = v_partner and customer_org_id = v_org_refund and product_id = v_prod;
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-ref-refund-' || v_org_refund::text,
    'eventType', 'refund',
    'customerOrgId', v_org_refund,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'reversed'
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_refund and status = 'reversed')
    and exists (
      select 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_refund and entry_type = 'reversal'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'refund_reversal_ledger', 'ok', v_ok, 'r', v_sale
  ));

  -- Chargeback path
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-cb-1-' || v_org_cb::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_cb,
    'productKey', 'kompis_web',
    'periodOrdinal', 1
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-cb-2-' || v_org_cb::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_cb,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  select id into v_sale_cb
  from public.csp_qualified_sales
  where partner_id = v_partner and customer_org_id = v_org_cb and product_id = v_prod;
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-cb-chargeback-' || v_org_cb::text,
    'eventType', 'chargeback',
    'customerOrgId', v_org_cb,
    'productKey', 'kompis_web',
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'reversed'
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_cb and status = 'reversed')
    and exists (
      select 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_cb and entry_type = 'reversal'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'chargeback_reversal_ledger', 'ok', v_ok, 'r', v_sale
  ));

  -- Failed payment (no attribution)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-fail-' || gen_random_uuid()::text,
    'eventType', 'paid_period',
    'customerOrgId', gen_random_uuid(),
    'productKey', 'kompis_web',
    'periodOrdinal', 1
  ));
  v_ok := coalesce((v_sale->>'found')::boolean, true) is false
    and coalesce(v_sale->>'error', '') = 'no_attribution';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'failed_payment_no_attribution', 'ok', v_ok, 'r', v_sale
  ));

  -- Zero commission (configured amount 0) — still qualifies + ledger 0
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-zero-1-' || v_org_zero::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_zero,
    'productKey', 'ssv3_zero_' || v_suffix,
    'periodOrdinal', 1
  ));
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-zero-2-' || v_org_zero::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_zero,
    'productKey', 'ssv3_zero_' || v_suffix,
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and exists (
      select 1 from public.csp_qualified_sales
      where partner_id = v_partner and customer_org_id = v_org_zero and product_id = v_zero_prod
        and status = 'earned' and snapshot_amount = 0
    )
    and exists (
      select 1 from public.csp_commission_ledger l
      join public.csp_qualified_sales q on q.id = l.qualified_sale_id
      where q.product_id = v_zero_prod and l.entry_type = 'earned' and l.amount = 0
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'zero_configured_commission', 'ok', v_ok, 'r', v_sale
  ));

  -- Unconfigured commission (no rate version) — fail closed
  insert into public.customers (id) values (v_org_unconf);
  insert into public.organizations (id, name, slug)
  values (v_org_unconf, 'SS V3 Org Unconf', 'csp-ss-v3-u-' || v_suffix);
  insert into public.csp_attribution_links (partner_id, code, channel_origin, active)
  values (v_partner, v_code || 'u', 'referral_link', true)
  returning id into v_link_unconf;
  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  ) values (v_link_unconf, v_partner, v_org_unconf, now(), now(), now() + interval '90 days');

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-unconf-1-' || v_org_unconf::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_unconf,
    'productKey', 'ssv3_unconf_' || v_suffix,
    'periodOrdinal', 1
  ));
  v_ok := coalesce((v_sale->>'found')::boolean, true) is false
    and coalesce(v_sale->>'error', '') = 'no_commission_rate';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'unconfigured_commission_fail_closed', 'ok', v_ok, 'r', v_sale
  ));

  -- Annual subscription — first paid period qualifies (earn_at = 1)
  insert into public.customers (id) values (v_org_annual);
  insert into public.organizations (id, name, slug)
  values (v_org_annual, 'SS V3 Org Annual', 'csp-ss-v3-ann-' || v_suffix);
  insert into public.csp_attribution_links (partner_id, code, channel_origin, active)
  values (v_partner, v_code || 'y', 'referral_link', true)
  returning id into v_link_annual;
  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  ) values (v_link_annual, v_partner, v_org_annual, now(), now(), now() + interval '90 days');

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-ann-1-' || v_org_annual::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_annual,
    'productKey', 'kompis_web',
    'periodOrdinal', 1,
    'billingInterval', 'annual'
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and coalesce(v_sale->>'billing_interval', '') = 'annual'
    and exists (
      select 1 from public.csp_qualified_sales
      where partner_id = v_partner and customer_org_id = v_org_annual and product_id = v_prod
        and status = 'earned' and paid_periods_count >= 1
    )
    and exists (
      select 1 from public.csp_commission_ledger l
      join public.csp_qualified_sales q on q.id = l.qualified_sale_id
      where q.customer_org_id = v_org_annual and l.entry_type = 'earned'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'annual_first_payment_earned', 'ok', v_ok, 'r', v_sale
  ));

  -- Discount field ignored for fixed snapshot (amount still from rate version)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'ssv3-ann-2-discount-' || v_org_annual::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_annual,
    'productKey', 'kompis_web',
    'periodOrdinal', 2,
    'billingInterval', 'annual',
    'discountAmount', 100,
    'netExVatAfterDiscount', 1
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'renewal_no_commission'
    and exists (
      select 1 from public.csp_qualified_sales
      where customer_org_id = v_org_annual and product_id = v_prod
        and snapshot_amount = v_snapshot
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'discount_ignored_fixed_snapshot', 'ok', v_ok, 'r', v_sale
  ));

  -- Historical rate still present (not mutated by settlement)
  v_ok := exists (
    select 1 from public.csp_commission_rate_versions where id = v_rate_id and amount = v_snapshot
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'historical_commission_rule_preserved', 'ok', v_ok, 'rate_id', v_rate_id
  ));

  -- Percent commission rule persistence (variant Core — catalog; settlement uses product fixed snapshot)
  v_ok := to_regclass('public.csp_variant_commission_rate_versions') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'csp_variant_commission_rate_versions'
        and column_name = 'model'
    )
    and exists (
      select 1
      from public.csp_variant_commission_rate_versions
      where model = 'percent'
      limit 1
    );
  -- Also accept empty Staging if table+model column exist (prior Phase1 upsert PASS)
  if not v_ok and to_regclass('public.csp_variant_commission_rate_versions') is not null then
    v_ok := exists (
      select 1 from information_schema.check_constraints c
      where c.constraint_schema = 'public'
        and c.check_clause ilike '%percent%'
        and c.constraint_name like '%csp_variant_commission%'
    ) or exists (
      select 1 from pg_constraint
      where conrelid = 'public.csp_variant_commission_rate_versions'::regclass
        and pg_get_constraintdef(oid) ilike '%percent%'
    );
  end if;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'percent_commission_core_contract_present',
    'ok', v_ok,
    'note', case when v_ok
      then 'variant percent Core present; settlement uses product fixed snapshot'
      else 'csp_variant_commission_rate_versions missing or no percent model'
    end
  ));

  -- Financial statistics (partner overview sales_summary + ledger)
  perform set_config('request.jwt.claim.sub', v_partner_auth::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_partner_auth::text, 'role', 'authenticated')::text,
    true
  );
  v_overview := public.csp_get_partner_overview();
  v_ok := coalesce((v_overview->>'found')::boolean, false)
    and (v_overview->'sales_summary') is not null
    and (v_overview->'sales_summary'->'by_status') is not null
    and (v_overview->'sales_summary'->'ledger_balance_by_currency') is not null;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'financial_statistics_partner_overview', 'ok', v_ok
  ));

  -- Platform financial open/unpaid settlement counts
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );
  v_overview := public.csp_get_platform_overview();
  v_ok := coalesce((v_overview->>'found')::boolean, false)
    and (v_overview ? 'open_settlements')
    and (v_overview ? 'unpaid_settlements_count');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'financial_statistics_platform_overview', 'ok', v_ok
  ));

  -- Cleanup (retain append-only ledger/audit/settlements; terminate partner)
  begin
    update public.csp_partner_profiles
    set status = 'terminated', display_name = left(display_name || ' [ssv3 cleaned]', 120)
    where id = v_partner;
    delete from public.platform_admins where auth_user_id = v_admin;
    update public.organizations
    set name = left(name || ' [ssv3 cleaned]', 120)
    where id in (v_org, v_org_refund, v_org_cb, v_org_zero, v_org_unconf, v_org_annual)
       or slug like 'csp-ss-v3-%' || v_suffix;
    -- Soft-close disposable products (keep rate history)
    update public.csp_sales_products
    set published = false,
        product_key = left(product_key || '_cleaned', 80),
        updated_at = now()
    where id in (v_zero_prod, v_unconf_prod);
  exception when others then
    null;
  end;

  return jsonb_build_object(
    'ok', not exists (select 1 from jsonb_array_elements(v_results) x where (x->>'ok')::boolean is not true),
    'status', 'AIPIFY_CSP_SALE_SETTLEMENT_STAGING_VERIFY_V3',
    'passed', (select count(*) from jsonb_array_elements(v_results) x where (x->>'ok')::boolean is true),
    'failed', (select count(*) from jsonb_array_elements(v_results) x where (x->>'ok')::boolean is not true),
    'results', v_results,
    'real_charge', false,
    'real_payout', false,
    'partner_id', v_partner,
    'settlement_id', v_settlement_id,
    'qualified_sale_id', v_sale_id
  );
exception when others then
  begin
    update public.csp_partner_profiles
    set status = 'terminated', display_name = left(display_name || ' [ssv3 cleaned]', 120)
    where display_name like 'SS V3 Fixture%';
    delete from public.platform_admins where auth_user_id in (
      select id from auth.users where email like 'csp-ss-v3-%@example.com'
    );
  exception when others then
    null;
  end;
  return jsonb_build_object('ok', false, 'error', SQLERRM, 'results', v_results);
end;
$$;

revoke all on function public._csp_sale_settlement_staging_verify_v3() from public, anon, authenticated;
grant execute on function public._csp_sale_settlement_staging_verify_v3() to service_role;
