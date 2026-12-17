-- DISPOSABLE Staging — terms-driven commission E2E.
-- Project: auedugihkduoaikfusqe ONLY. Never Production. Never real charge/payout.
-- Token: YES_STAGING_CSP_COMMISSION_TERMS_DRIVEN_SETTLEMENT_VERIFY_V5
-- Depends: csp_commission_terms_driven_settlement_v5 applied.
-- Uses csp_transition_settlement for settlement path (not direct status updates).

create or replace function public._csp_commission_terms_driven_settlement_staging_verify_v5()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_results jsonb := '[]'::jsonb;
  v_admin uuid := gen_random_uuid();
  v_partner_auth uuid := gen_random_uuid();
  v_org_first uuid := gen_random_uuid();
  v_org_second uuid := gen_random_uuid();
  v_org_recur uuid := gen_random_uuid();
  v_org_none uuid := gen_random_uuid();
  v_org_partial uuid := gen_random_uuid();
  v_partner uuid;
  v_prod uuid;
  v_sale jsonb;
  v_r jsonb;
  v_ok boolean;
  v_sale_id uuid;
  v_sale_partial uuid;
  v_settlement_id uuid;
  v_ledger_count int;
  v_ledger_sum numeric(12, 2);
  v_pwd text := extensions.crypt('csp-terms-v5-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_code text := 'trm5' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_suffix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_pk text := 'terms5_prod_' || v_suffix;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'csp_variant_commission_rate_versions'
      and column_name = 'earning_trigger'
  ) then
    return jsonb_build_object('ok', false, 'error', 'terms_v5_not_applied');
  end if;

  insert into public.csp_sales_products (
    product_key, fixed_commission_amount, currency, published,
    publish_sale, publish_app, master_active
  ) values (v_pk, 0, 'NOK', false, false, false, false)
  returning id into v_prod;

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label, sort_order, active
  ) values (v_pk, 'starter', 'Starter', 'Starter', 10, true)
  on conflict (product_key, variant_key) do nothing;

  -- first_confirmed on month
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'month', 'fixed', 200.00, null, 'NOK',
    null, true, now() - interval '1 day', 'first_confirmed_payment'
  );

  -- second_distinct on year (tests trigger ≠ interval hardcode)
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'year', 'fixed', 400.00, null, 'NOK',
    null, true, now() - interval '1 day', 'second_distinct_paid_period'
  );

  -- recurring every payment (percent 10%)
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'pro', 'month', 'percent', null, 10.0000, 'NOK',
    'net_ex_vat_after_discount', true, now() - interval '1 day', 'every_qualifying_payment'
  );

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label, sort_order, active
  ) values (v_pk, 'pro', 'Pro', 'Pro', 20, true)
  on conflict (product_key, variant_key) do nothing;

  -- none
  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger
  ) values (
    v_prod, 'starter', 'one_time', 'fixed', 50.00, null, 'NOK',
    null, true, now() - interval '1 day', 'none'
  );

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (v_inst, v_admin, 'authenticated', 'authenticated',
     'csp-terms-v5-admin-' || v_admin::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_partner_auth, 'authenticated', 'authenticated',
     'csp-terms-v5-partner-' || v_partner_auth::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

  insert into public.platform_admins (auth_user_id, role) values (v_admin, 'platform_support');
  insert into public.csp_partner_profiles (auth_user_id, display_name, country, status)
  values (v_partner_auth, 'Terms V5 Partner', 'NO', 'active')
  returning id into v_partner;

  insert into public.customers (id)
  values (v_org_first), (v_org_second), (v_org_recur), (v_org_none), (v_org_partial);
  insert into public.organizations (id, name, slug) values
    (v_org_first, 'Terms First', 'trm5-f-' || v_suffix),
    (v_org_second, 'Terms Second', 'trm5-s-' || v_suffix),
    (v_org_recur, 'Terms Recur', 'trm5-r-' || v_suffix),
    (v_org_none, 'Terms None', 'trm5-n-' || v_suffix),
    (v_org_partial, 'Terms Partial', 'trm5-p-' || v_suffix);

  insert into public.csp_attribution_links (partner_id, code, channel_origin, active) values
    (v_partner, v_code || 'f', 'referral_link', true),
    (v_partner, v_code || 's', 'referral_link', true),
    (v_partner, v_code || 'r', 'referral_link', true),
    (v_partner, v_code || 'n', 'referral_link', true),
    (v_partner, v_code || 'p', 'referral_link', true);

  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  )
  select l.id, v_partner, o.id, now(), now(), now() + interval '90 days'
  from (values
    (v_code || 'f', v_org_first),
    (v_code || 's', v_org_second),
    (v_code || 'r', v_org_recur),
    (v_code || 'n', v_org_none),
    (v_code || 'p', v_org_partial)
  ) as x(code, org)
  join public.csp_attribution_links l on l.code = x.code
  join lateral (select x.org as id) o on true;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- 1) first_confirmed monthly → earn on period 1
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-first-1-' || v_org_first::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_first,
    'productKey', v_pk,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 1
  ));
  select id into v_sale_id from public.csp_qualified_sales
  where customer_org_id = v_org_first and product_id = v_prod;
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and coalesce(v_sale->>'earning_trigger', '') = 'first_confirmed_payment'
    and exists (
      select 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_id and entry_type = 'earned' and amount = 200
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_first_confirmed_monthly_earns_period_1', 'ok', v_ok, 'r', v_sale
  ));

  -- Settlement via operational RPC
  insert into public.csp_monthly_settlements (partner_id, period_month, status, total_amount, currency)
  values (v_partner, to_char(timezone('Europe/Oslo', now()), 'YYYY-MM'), 'open', 200, 'NOK')
  on conflict (partner_id, period_month) do update
    set status = 'open', total_amount = excluded.total_amount
  returning id into v_settlement_id;

  insert into public.csp_settlement_lines (settlement_id, qualified_sale_id, amount, currency)
  values (v_settlement_id, v_sale_id, 200, 'NOK');

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  v_r := public.csp_transition_settlement(v_settlement_id, 'approved', null, null, null);
  v_ok := coalesce((v_r->>'found')::boolean, false)
    and exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'approved');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_settlement_approved_via_rpc', 'ok', v_ok, 'r', v_r
  ));

  v_r := public.csp_transition_settlement(v_settlement_id, 'closed', null, null, null);
  v_ok := exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'closed');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_settlement_closed_via_rpc', 'ok', v_ok, 'r', v_r
  ));

  v_r := public.csp_transition_settlement(
    v_settlement_id, 'paid', 'staging_synthetic_payout_terms_v5', now(), 'STAGING-SYNTH-PAYOUT-TERMS-V5'
  );
  v_ok := exists (select 1 from public.csp_monthly_settlements where id = v_settlement_id and status = 'paid')
    and exists (
      select 1 from public.csp_commission_ledger
      where settlement_id = v_settlement_id and entry_type = 'payout'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_settlement_paid_payout_registration_via_rpc', 'ok', v_ok, 'r', v_r
  ));

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- 2) second_distinct on ANNUAL — period 1 awaits (terms override old annual=1 hardcode)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-sec-1-' || v_org_second::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_second,
    'productKey', v_pk,
    'variantKey', 'starter',
    'billingInterval', 'annual',
    'periodOrdinal', 1
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'awaiting_second_payment'
    and coalesce(v_sale->>'earning_trigger', '') = 'second_distinct_paid_period';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_second_trigger_on_annual_awaits_period_1', 'ok', v_ok, 'r', v_sale
  ));

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-sec-2-' || v_org_second::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_second,
    'productKey', v_pk,
    'variantKey', 'starter',
    'billingInterval', 'annual',
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned'
    and exists (
      select 1 from public.csp_commission_ledger l
      join public.csp_qualified_sales q on q.id = l.qualified_sale_id
      where q.customer_org_id = v_org_second and l.entry_type = 'earned' and l.amount = 400
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_second_trigger_on_annual_earns_period_2', 'ok', v_ok, 'r', v_sale
  ));

  -- 3) recurring every_qualifying_payment — 3 periods → 3 ledger rows (10% of nets)
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-rec-1-' || v_org_recur::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_recur,
    'productKey', v_pk,
    'variantKey', 'pro',
    'billingInterval', 'monthly',
    'periodOrdinal', 1,
    'netExVatAfterDiscount', 1000
  ));
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-rec-2-' || v_org_recur::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_recur,
    'productKey', v_pk,
    'variantKey', 'pro',
    'billingInterval', 'monthly',
    'periodOrdinal', 2,
    'netExVatAfterDiscount', 1000
  ));
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-rec-3-' || v_org_recur::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_recur,
    'productKey', v_pk,
    'variantKey', 'pro',
    'billingInterval', 'monthly',
    'periodOrdinal', 3,
    'netExVatAfterDiscount', 800
  ));
  select count(*), coalesce(sum(amount), 0)
  into v_ledger_count, v_ledger_sum
  from public.csp_commission_ledger l
  join public.csp_qualified_sales q on q.id = l.qualified_sale_id
  where q.customer_org_id = v_org_recur and l.entry_type = 'earned';
  v_ok := v_ledger_count = 3 and v_ledger_sum = 280.00 -- 100+100+80
    and coalesce(v_sale->>'recurring', '') in ('true', 't');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_recurring_three_periods_ledger_amounts',
    'ok', v_ok,
    'ledger_count', v_ledger_count,
    'ledger_sum', v_ledger_sum,
    'r', v_sale
  ));

  -- 4) none → disabled
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-none-1-' || v_org_none::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_none,
    'productKey', v_pk,
    'variantKey', 'starter',
    'billingInterval', 'one_time',
    'periodOrdinal', 1
  ));
  v_ok := coalesce((v_sale->>'found')::boolean, true) is false
    and coalesce(v_sale->>'error', '') = 'commission_disabled_by_terms';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_none_commission_disabled', 'ok', v_ok, 'r', v_sale
  ));

  -- 5) partial refund → review, no reversal
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-part-1-' || v_org_partial::text,
    'eventType', 'paid_period',
    'customerOrgId', v_org_partial,
    'productKey', v_pk,
    'variantKey', 'starter',
    'billingInterval', 'monthly',
    'periodOrdinal', 1
  ));
  select id into v_sale_partial from public.csp_qualified_sales
  where customer_org_id = v_org_partial and product_id = v_prod;

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'trm5-part-ref-' || v_org_partial::text,
    'eventType', 'refund',
    'customerOrgId', v_org_partial,
    'productKey', v_pk,
    'periodOrdinal', 1,
    'full', false,
    'refundAmount', 50
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'partial_refund_review'
    and exists (select 1 from public.csp_qualified_sales where id = v_sale_partial and status = 'earned')
    and not exists (
      select 1 from public.csp_commission_ledger
      where qualified_sale_id = v_sale_partial and entry_type = 'reversal'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'terms_partial_refund_review_no_reversal', 'ok', v_ok, 'r', v_sale
  ));

  update public.csp_product_variants set active = false where product_key = v_pk;
  update public.csp_sales_products
  set published = false, publish_sale = false, publish_app = false, master_active = false
  where id = v_prod;

  return jsonb_build_object(
    'ok', (select bool_and(coalesce((e->>'ok')::boolean, false)) from jsonb_array_elements(v_results) e),
    'passed', (select count(*) from jsonb_array_elements(v_results) e where coalesce((e->>'ok')::boolean, false)),
    'failed', (select count(*) from jsonb_array_elements(v_results) e where not coalesce((e->>'ok')::boolean, false)),
    'results', v_results,
    'sale_id', v_sale_id,
    'settlement_id', v_settlement_id,
    'partner_id', v_partner,
    'real_charge', false,
    'real_payout', false
  );
end;
$$;

revoke all on function public._csp_commission_terms_driven_settlement_staging_verify_v5()
  from public, anon, authenticated;
grant execute on function public._csp_commission_terms_driven_settlement_staging_verify_v5()
  to service_role;
