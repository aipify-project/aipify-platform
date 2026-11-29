-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 — Platform admin upsert for Sales Partner license levels
--
-- Lets Platform administrators create/update packages in Core (authoritative SoR).
-- Frontend must read levels from Core — never hardcode product prices.
--
-- Custom: max_active_sellers and/or price_amount_major may be null until configured.
-- Checkout must refuse purchasable when price or seats unset (see commerce bind).
--
-- NON-EFFECTS: No Production. No Stripe creates. No payment. No license grant.

create or replace function public.upsert_sales_partner_license_level(
  p_license_level_key text,
  p_label text,
  p_max_active_sellers integer default null,
  p_currency text default null,
  p_price_amount_major numeric default null,
  p_active boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(coalesce(p_license_level_key, '')));
  v_label text := trim(coalesce(p_label, ''));
  v_currency text := nullif(upper(trim(coalesce(p_currency, ''))), '');
  v_row public.sales_partner_license_levels%rowtype;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;

  if v_key = '' or v_key !~ '^[a-z][a-z0-9_]{0,63}$' then
    raise exception 'invalid_license_level_key';
  end if;
  if v_label = '' then
    raise exception 'label_required';
  end if;
  if p_max_active_sellers is not null and p_max_active_sellers < 0 then
    raise exception 'invalid_max_active_sellers';
  end if;
  if v_currency is not null and v_currency !~ '^[A-Z]{3}$' then
    raise exception 'invalid_currency';
  end if;
  if p_price_amount_major is not null and p_price_amount_major < 0 then
    raise exception 'invalid_price_amount_major';
  end if;
  -- Priced packages require currency; custom may omit both until configured.
  if p_price_amount_major is not null and v_currency is null then
    raise exception 'currency_required_when_price_set';
  end if;

  insert into public.sales_partner_license_levels (
    license_level_key, label, max_active_sellers, currency, price_amount_major, active, created_at
  ) values (
    v_key, v_label, p_max_active_sellers, v_currency, p_price_amount_major, coalesce(p_active, true), now()
  )
  on conflict (license_level_key) do update set
    label = excluded.label,
    max_active_sellers = excluded.max_active_sellers,
    currency = excluded.currency,
    price_amount_major = excluded.price_amount_major,
    active = excluded.active
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'license_level_key', v_row.license_level_key,
    'label', v_row.label,
    'max_active_sellers', v_row.max_active_sellers,
    'currency', v_row.currency,
    'price_amount_major', v_row.price_amount_major,
    'active', v_row.active,
    'checkout_eligible', (
      v_row.active
      and v_row.max_active_sellers is not null
      and v_row.currency is not null
      and v_row.price_amount_major is not null
    )
  );
end;
$$;

revoke all on function public.upsert_sales_partner_license_level(text, text, integer, text, numeric, boolean)
  from public, anon, authenticated;
grant execute on function public.upsert_sales_partner_license_level(text, text, integer, text, numeric, boolean)
  to service_role;

create or replace function public.list_sales_partner_license_levels()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Platform admin: full catalog. Authenticated tenants: active levels only
  -- (prices from Core — never invent client-side).
  if coalesce(public.is_platform_admin(), false) then
    return coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'license_level_key', l.license_level_key,
            'label', l.label,
            'max_active_sellers', l.max_active_sellers,
            'currency', l.currency,
            'price_amount_major', l.price_amount_major,
            'active', l.active,
            'vat', 'exclusive',
            'billing_interval', 'month',
            'binding_period', false,
            'checkout_eligible', (
              l.active
              and l.max_active_sellers is not null
              and l.currency is not null
              and l.price_amount_major is not null
            )
          )
          order by
            case l.license_level_key
              when 'starter' then 1
              when 'business' then 2
              when 'professional' then 3
              when 'enterprise' then 4
              when 'custom' then 5
              else 100
            end,
            l.license_level_key
        )
        from public.sales_partner_license_levels l
      ),
      '[]'::jsonb
    );
  end if;

  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'license_level_key', l.license_level_key,
          'label', l.label,
          'max_active_sellers', l.max_active_sellers,
          'currency', l.currency,
          'price_amount_major', l.price_amount_major,
          'active', l.active,
          'vat', 'exclusive',
          'billing_interval', 'month',
          'binding_period', false,
          'checkout_eligible', (
            l.active
            and l.max_active_sellers is not null
            and l.currency is not null
            and l.price_amount_major is not null
          )
        )
        order by
          case l.license_level_key
            when 'starter' then 1
            when 'business' then 2
            when 'professional' then 3
            when 'enterprise' then 4
            when 'custom' then 5
            else 100
          end,
          l.license_level_key
      )
      from public.sales_partner_license_levels l
      where l.active
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.list_sales_partner_license_levels() from public, anon;
grant execute on function public.list_sales_partner_license_levels() to authenticated, service_role;
