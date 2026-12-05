-- ROLLBACK / recovery for Shopify compliance durable requests candidate.
-- Nondestructive preference: drop only objects introduced by
-- 20261205223000_shopify_compliance_durable_requests_v1.sql
-- Does NOT hard-delete app_portal_integration_connections / vault history.
-- Only run after owner YES naming this rollback file + SHA256.

begin;

drop function if exists public.process_shopify_compliance_request(uuid, boolean);
drop function if exists public.enqueue_shopify_compliance_request(
  text, text, text, text, jsonb, text, text, integer
);
drop table if exists public.shopify_compliance_requests;

commit;
