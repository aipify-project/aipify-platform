-- ROLLBACK / recovery for Sales Partner store attribution Core persistence Staging pack.
-- Nondestructive preference: drop only objects introduced by 20261205070000–73000.
-- Does NOT drop sales_partner_merchant_sales_links rows/table (pre-existing).
-- Does NOT touch conversion ledger / SCC / payment handoff.
-- Only run after owner YES naming this rollback file + SHA256.

begin;

-- Attribution policy
drop function if exists public.upsert_sales_partner_attribution_policy(text, text, integer, text, text);
drop function if exists public.get_sales_partner_attribution_policy(text);
drop table if exists public.sales_partner_attribution_policy;

-- Collections + link-kind helpers
drop function if exists public.upsert_sales_partner_merchant_sales_link_v2(
  text, text, text, text, uuid, text, uuid, uuid, text
);
drop function if exists public.resolve_sales_partner_seller_collection(text, uuid);
drop function if exists public.upsert_sales_partner_seller_collection(text, uuid, uuid, text, uuid[], text);
drop function if exists public.list_sales_partner_seller_collections(text, uuid);
drop table if exists public.sales_partner_merchant_seller_collection_items;
drop table if exists public.sales_partner_merchant_seller_collections;

-- Drop added columns only if no product/collection links depend on them (owner-approved empty check recommended).
alter table public.sales_partner_merchant_sales_links
  drop constraint if exists sales_partner_merchant_sales_links_link_kind_check;
alter table public.sales_partner_merchant_sales_links
  drop column if exists collection_id,
  drop column if exists product_id,
  drop column if exists link_kind;

-- Product commission writers
drop function if exists public.archive_sales_partner_merchant_product(uuid, boolean, text);
drop function if exists public.publish_sales_partner_merchant_product(uuid, boolean, text);
drop function if exists public.upsert_sales_partner_merchant_product(
  text, uuid, text, bigint, text, text, bigint, integer, text, text, text, text, integer, boolean, boolean, boolean, text, text, text, text, text, text
);
drop function if exists public.list_sales_partner_merchant_products(text, boolean);

-- Product schema (only if empty — caller must verify row counts before rollback YES)
drop table if exists public.sales_partner_merchant_product_rule_versions;
drop table if exists public.sales_partner_merchant_product_mappings;
drop table if exists public.sales_partner_merchant_products;
drop table if exists public.sales_partner_program_commission_scope;

commit;
