-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 — Sales Partner commercial license levels (OWNER APPROVED 2026-11-29)
--
-- Source: AIPIFY_SALES_PARTNER_COMMERCIAL_PRICING_OWNER_APPROVED
-- Core is authoritative for prices, capacity, and license levels.
-- Prices ex VAT. Same functionality all levels. Monthly, no binding period.
--
-- SUPERSEDES: staging_sales_partner_license_level_seed_v1.sql (sentinel-only draft)
--
-- Levels:
--   starter       — 10 seats  — 499 NOK/mnd
--   business      — 50 seats  — 1499 NOK/mnd
--   professional  — 100 seats — 2499 NOK/mnd
--   enterprise    — 250 seats — 4999 NOK/mnd
--   custom        — capacity + price individually agreed (NULL until configured)
--
-- NON-EFFECTS: No Production. No Stripe objects. No payment. No license grant.

do $$
begin
  if to_regclass('public.sales_partner_license_levels') is null then
    raise exception 'sales_partner_license_levels_missing';
  end if;

  insert into public.sales_partner_license_levels (
    license_level_key, label, max_active_sellers, currency, price_amount_major, active, created_at
  ) values
    ('starter', 'Sales Partner Starter', 10, 'NOK', 499.00, true, now()),
    ('business', 'Sales Partner Business', 50, 'NOK', 1499.00, true, now()),
    ('professional', 'Sales Partner Professional', 100, 'NOK', 2499.00, true, now()),
    ('enterprise', 'Sales Partner Enterprise', 250, 'NOK', 4999.00, true, now()),
    ('custom', 'Sales Partner Custom', null, null, null, true, now())
  on conflict (license_level_key) do update set
    label = excluded.label,
    max_active_sellers = excluded.max_active_sellers,
    currency = excluded.currency,
    price_amount_major = excluded.price_amount_major,
    active = true;
end $$;
