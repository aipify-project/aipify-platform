-- ROLLBACK candidate for 20261218020000_sales_partner_merchant_product_variants_json_v1
-- Nondestructive preference: drop setter only and leave column (data retained).
-- Full rollback drops column — only with explicit owner YES for data loss.

begin;

drop function if exists public.set_sales_partner_merchant_product_variants(uuid, jsonb, text);

-- Restore list without variants_json field (re-apply prior writer list body if needed).
-- Column retained by default to avoid data loss:
-- alter table public.sales_partner_merchant_products drop column if exists variants_json;

commit;
