-- DISPOSABLE Staging — recurring start/duration + per-period refund + multi-settlement.
-- Project: auedugihkduoaikfusqe ONLY. Never Production. Never real charge/payout.
-- Depends: csp_commission_recurring_period_settlement_v5_1 applied.

create or replace function public._csp_commission_recurring_period_settlement_staging_verify_v5_1()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_results jsonb := '[]'::jsonb;
  v_admin uuid := gen_random_uuid();
  v_partner_auth uuid := gen_random_uuid();
  v_org_dur uuid := gen_random_uuid();
  v_org_multi uuid := gen_random_uuid();
  v_org_ref uuid := gen_random_uuid();
  v_partner uuid;
  v_prod uuid;
  v_sale jsonb;
  v_r jsonb;
  v_ok boolean;
  v_sale_id uuid;
  v_settle_a uuid;
  v_settle_b uuid;
  v_ledger_count int;
  v_ledger_sum numeric(12, 2);
  v_rev_count int;
  v_earned_left int;
  v_status text;
  v_trig_before text;
  v_trig_after text;
  v_pwd text := extensions.crypt('csp-rec-v51-x', extensions.gen_salt('bf'));
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_code text := 'rcv51' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_suffix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_pk text := 'rec51_prod_' || v_suffix;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'csp_variant_commission_rate_versions'
      and column_name = 'recurring_start_period'
  ) then
    return jsonb_build_object('ok', false, 'error', 'recurring_v5_1_not_applied');
  end if;

  insert into public.csp_sales_products (
    product_key, fixed_commission_amount, currency, published,
    publish_sale, publish_app, master_active
  ) values (v_pk, 0, 'NOK', false, false, false, false)
  returning id into v_prod;

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label, sort_order, active
  ) values
    (v_pk, 'dur', 'Dur', 'Dur', 10, true),
    (v_pk, 'multi', 'Multi', 'Multi', 20, true),
    (v_pk, 'ref', 'Ref', 'Ref', 30, true)
  on conflict (product_key, variant_key) do nothing;

  insert into public.csp_variant_commission_rate_versions (
    product_id, variant_key, billing_interval, model, amount, rate_pct, currency,
    percent_basis, active, effective_from, earning_trigger,
    recurring_start_period, recurring_max_periods
  ) values
    (v_prod, 'dur', 'month', 'fixed', 100.00, null, 'NOK',
     null, true, now() - interval '1 day', 'every_qualifying_payment', 2, 2),
    (v_prod, 'multi', 'month', 'percent', null, 10.0000, 'NOK',
     'net_ex_vat_after_discount', true, now() - interval '1 day', 'every_qualifying_payment', 1, null),
    (v_prod, 'ref', 'month', 'fixed', 150.00, null, 'NOK',
     null, true, now() - interval '1 day', 'every_qualifying_payment', 1, null);

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (v_inst, v_admin, 'authenticated', 'authenticated',
     'csp-rec51-admin-' || v_admin::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_partner_auth, 'authenticated', 'authenticated',
     'csp-rec51-partner-' || v_partner_auth::text || '@example.com', v_pwd,
     now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

  insert into public.platform_admins (auth_user_id, role) values (v_admin, 'platform_support');
  insert into public.csp_partner_profiles (auth_user_id, display_name, country, status)
  values (v_partner_auth, 'Recurring V51 Partner', 'NO', 'active')
  returning id into v_partner;

  insert into public.customers (id) values (v_org_dur), (v_org_multi), (v_org_ref);
  insert into public.organizations (id, name, slug) values
    (v_org_dur, 'Rec Dur', 'rcv51-d-' || v_suffix),
    (v_org_multi, 'Rec Multi', 'rcv51-m-' || v_suffix),
    (v_org_ref, 'Rec Ref', 'rcv51-r-' || v_suffix);

  insert into public.csp_attribution_links (partner_id, code, channel_origin, active) values
    (v_partner, v_code || 'd', 'referral_link', true),
    (v_partner, v_code || 'm', 'referral_link', true),
    (v_partner, v_code || 'r', 'referral_link', true);

  insert into public.csp_attributed_registrations (
    link_id, partner_id, customer_org_id, attributed_at, registered_at, window_expires_at
  )
  select l.id, v_partner, o.id, now(), now(), now() + interval '90 days'
  from (values
    (v_code || 'd', v_org_dur),
    (v_code || 'm', v_org_multi),
    (v_code || 'r', v_org_ref)
  ) as x(code, org)
  join public.csp_attribution_links l on l.code = x.code
  join lateral (select x.org as id) o on true;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);

  -- 1) start/duration
  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-dur-1-' || v_org_dur::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_dur,
    'productKey', v_pk, 'variantKey', 'dur', 'billingInterval', 'monthly',
    'periodOrdinal', 1
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'awaiting_recurring_start';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_start_period_2_skips_period_1', 'ok', v_ok, 'r', v_sale
  ));

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-dur-2-' || v_org_dur::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_dur,
    'productKey', v_pk, 'variantKey', 'dur', 'billingInterval', 'monthly',
    'periodOrdinal', 2
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_start_period_2_earns_period_2', 'ok', v_ok, 'r', v_sale
  ));

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-dur-3-' || v_org_dur::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_dur,
    'productKey', v_pk, 'variantKey', 'dur', 'billingInterval', 'monthly',
    'periodOrdinal', 3
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_max_2_earns_period_3', 'ok', v_ok, 'r', v_sale
  ));

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-dur-4-' || v_org_dur::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_dur,
    'productKey', v_pk, 'variantKey', 'dur', 'billingInterval', 'monthly',
    'periodOrdinal', 4
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'recurring_duration_exhausted';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_max_2_blocks_period_4', 'ok', v_ok, 'r', v_sale
  ));

  -- 2) multi-settlement via operational RPC
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-m-1-' || v_org_multi::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_multi,
    'productKey', v_pk, 'variantKey', 'multi', 'billingInterval', 'monthly',
    'periodOrdinal', 1, 'netExVatAfterDiscount', 1000
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-m-2-' || v_org_multi::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_multi,
    'productKey', v_pk, 'variantKey', 'multi', 'billingInterval', 'monthly',
    'periodOrdinal', 2, 'netExVatAfterDiscount', 1000
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-m-3-' || v_org_multi::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_multi,
    'productKey', v_pk, 'variantKey', 'multi', 'billingInterval', 'monthly',
    'periodOrdinal', 3, 'netExVatAfterDiscount', 500
  ));

  select id into v_sale_id from public.csp_qualified_sales
  where customer_org_id = v_org_multi and product_id = v_prod;

  select count(*), coalesce(sum(amount), 0)
  into v_ledger_count, v_ledger_sum
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_id and entry_type = 'earned';

  insert into public.csp_monthly_settlements (partner_id, period_month, status, total_amount, currency)
  values (
    v_partner,
    to_char(timezone('Europe/Oslo', now()) - interval '1 month', 'YYYY-MM'),
    'open', 200, 'NOK'
  )
  on conflict (partner_id, period_month) do update
    set status = 'open', total_amount = excluded.total_amount
  returning id into v_settle_a;
  insert into public.csp_settlement_lines (settlement_id, qualified_sale_id, amount, currency, period_ordinal)
  values
    (v_settle_a, v_sale_id, 100, 'NOK', 1),
    (v_settle_a, v_sale_id, 100, 'NOK', 2);

  insert into public.csp_monthly_settlements (partner_id, period_month, status, total_amount, currency)
  values (
    v_partner,
    to_char(timezone('Europe/Oslo', now()), 'YYYY-MM'),
    'open', 50, 'NOK'
  )
  on conflict (partner_id, period_month) do update
    set status = 'open', total_amount = excluded.total_amount
  returning id into v_settle_b;
  insert into public.csp_settlement_lines (settlement_id, qualified_sale_id, amount, currency, period_ordinal)
  values (v_settle_b, v_sale_id, 50, 'NOK', 3);

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text,
    true
  );

  v_r := public.csp_transition_settlement(v_settle_a, 'approved', null, null, null);
  v_r := public.csp_transition_settlement(v_settle_a, 'closed', null, null, null);
  v_r := public.csp_transition_settlement(
    v_settle_a, 'paid', 'staging_synth_v51_a', now(), 'STAGING-V51-A'
  );
  v_r := public.csp_transition_settlement(v_settle_b, 'approved', null, null, null);
  v_r := public.csp_transition_settlement(v_settle_b, 'closed', null, null, null);
  v_r := public.csp_transition_settlement(
    v_settle_b, 'paid', 'staging_synth_v51_b', now(), 'STAGING-V51-B'
  );

  v_ok := v_ledger_count = 3 and v_ledger_sum = 250.00
    and exists (select 1 from public.csp_monthly_settlements where id = v_settle_a and status = 'paid')
    and exists (select 1 from public.csp_monthly_settlements where id = v_settle_b and status = 'paid');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_multi_settlement_two_months_via_rpc',
    'ok', v_ok,
    'ledger_count', v_ledger_count,
    'ledger_sum', v_ledger_sum,
    'settle_a', v_settle_a,
    'settle_b', v_settle_b,
    'r', v_r
  ));

  -- 3) per-period refund preserves siblings + future earn
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-r-1-' || v_org_ref::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_ref,
    'productKey', v_pk, 'variantKey', 'ref', 'billingInterval', 'monthly',
    'periodOrdinal', 1
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-r-2-' || v_org_ref::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_ref,
    'productKey', v_pk, 'variantKey', 'ref', 'billingInterval', 'monthly',
    'periodOrdinal', 2
  ));
  perform public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-r-3-' || v_org_ref::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_ref,
    'productKey', v_pk, 'variantKey', 'ref', 'billingInterval', 'monthly',
    'periodOrdinal', 3
  ));

  select id into v_sale_id from public.csp_qualified_sales
  where customer_org_id = v_org_ref and product_id = v_prod;

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-r-ref2-' || v_org_ref::text,
    'eventType', 'refund', 'customerOrgId', v_org_ref,
    'productKey', v_pk, 'periodOrdinal', 2, 'full', true
  ));

  select count(*) into v_rev_count
  from public.csp_commission_ledger
  where qualified_sale_id = v_sale_id and entry_type = 'reversal'
    and idempotency_key = 'csp:reversal:' || v_sale_id::text || ':period:2';

  select count(*) into v_earned_left
  from public.csp_commission_ledger l
  where l.qualified_sale_id = v_sale_id and l.entry_type = 'earned'
    and not exists (
      select 1 from public.csp_commission_ledger r
      where r.qualified_sale_id = v_sale_id and r.entry_type = 'reversal'
        and r.idempotency_key = replace(l.idempotency_key, ':earned:', ':reversal:')
    );

  select status into v_status from public.csp_qualified_sales where id = v_sale_id;

  v_ok := coalesce(v_sale->>'outcome', '') = 'period_reversed'
    and v_rev_count = 1
    and v_earned_left = 2
    and v_status = 'earned';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_period_refund_preserves_sibling_earnings',
    'ok', v_ok, 'r', v_sale, 'earned_left', v_earned_left, 'status', v_status
  ));

  v_sale := public.csp_apply_paid_period_event(jsonb_build_object(
    'eventId', 'v51-r-4-' || v_org_ref::text,
    'eventType', 'paid_period', 'customerOrgId', v_org_ref,
    'productKey', v_pk, 'variantKey', 'ref', 'billingInterval', 'monthly',
    'periodOrdinal', 4
  ));
  v_ok := coalesce(v_sale->>'outcome', '') = 'earned';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'recurring_future_period_earns_after_sibling_refund', 'ok', v_ok, 'r', v_sale
  ));

  -- 4) immutable set trigger
  select snapshot_earning_trigger into v_trig_before
  from public.csp_qualified_sales where id = v_sale_id;
  begin
    update public.csp_qualified_sales
    set snapshot_earning_trigger = 'first_confirmed_payment'
    where id = v_sale_id;
    v_ok := false;
  exception when others then
    v_ok := sqlerrm like 'csp_snapshot_immutable%';
  end;
  select snapshot_earning_trigger into v_trig_after
  from public.csp_qualified_sales where id = v_sale_id;
  v_ok := v_ok and v_trig_before = v_trig_after and v_trig_before = 'every_qualifying_payment';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'snapshot_earning_trigger_immutable_once_set',
    'ok', v_ok, 'before', v_trig_before, 'after', v_trig_after
  ));

  -- 5) preserved trigger
  v_ok := exists (
    select 1 from public.csp_qualified_sales
    where id = v_sale_id and snapshot_earning_trigger = 'every_qualifying_payment'
  );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    'id', 'historical_snapshot_trigger_preserved', 'ok', v_ok
  ));

  update public.csp_sales_products
  set published = false, publish_sale = false, publish_app = false, master_active = false
  where id = v_prod;

  return jsonb_build_object(
    'ok', (select bool_and(coalesce((e->>'ok')::boolean, false)) from jsonb_array_elements(v_results) e),
    'passed', (select count(*) from jsonb_array_elements(v_results) e where coalesce((e->>'ok')::boolean, false)),
    'failed', (select count(*) from jsonb_array_elements(v_results) e where not coalesce((e->>'ok')::boolean, false)),
    'results', v_results,
    'partner_id', v_partner,
    'real_charge', false,
    'real_payout', false
  );
end;
$$;

revoke all on function public._csp_commission_recurring_period_settlement_staging_verify_v5_1()
  from public, anon, authenticated;
grant execute on function public._csp_commission_recurring_period_settlement_staging_verify_v5_1()
  to service_role;
