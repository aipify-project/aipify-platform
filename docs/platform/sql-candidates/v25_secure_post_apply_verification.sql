-- READ-ONLY / POST-APPLY VERIFICATION HARNESS
-- Do NOT run mutating sections without a Staging sandbox org + owner YES.
-- Staging Core auedugihkduoaikfusqe: domain-license foundation ABSENT (perform/pool/_dl505_log).
-- Domain gate secure candidate is Production-targeted until Staging foundation exists.
--
-- A) Preflight (safe anywhere)
select
  to_regprocedure('public.fulfill_domain_license_purchase_from_verified_payment(uuid,integer,text,text,bigint,text,text,text,text)') as fulfill_sig,
  to_regprocedure('public.admin_provision_domain_license_capacity(uuid,integer,text,text)') as admin_domain_sig,
  to_regprocedure('public.admin_provision_commercial_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') as dispatcher_sig,
  to_regprocedure('public.admin_provision_product_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') as product_ent_sig,
  to_regclass('public.domain_license_fulfillment_ledger') as fulfill_ledger,
  to_regclass('public.admin_commercial_product_entitlements') as ent_ledger;

-- B) Grant matrix (expect: fulfill → service_role only; admin → authenticated)
select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in (
    'fulfill_domain_license_purchase_from_verified_payment',
    'admin_provision_domain_license_capacity',
    'admin_provision_commercial_entitlement',
    'admin_provision_product_entitlement',
    'admin_revoke_commercial_product_entitlement'
  )
order by routine_name, grantee;

-- C) Unauthorized caller expectations (run as anon / non-admin authenticated in Staging after apply)
--   select public.fulfill_domain_license_purchase_from_verified_payment(...); → permission denied OR forbidden
--   select public.admin_provision_commercial_entitlement(...); → forbidden for non-admin
--   select public.perform_domain_license_action('purchase_domain_license', '{"quantity":1}'); → payment_not_confirmed

-- D) Wrong tenant / wrong payment (service_role Staging sandbox only)
--   fulfill with customer_id mismatch → payment_organization_mismatch / payment_evidence_not_found
--   fulfill with amount_minor mismatch → payment_amount_mismatch
--   fulfill with wrong product_key → payment_product_mismatch / product_unsupported

-- E) Duplicate / concurrent idempotency
--   two calls same idempotency_key → second returns idempotent=true; purchased_licenses +qty once
--   two calls same stripe_event_id different keys → unique index blocks double expand

-- F) Paid license preservation
--   org with tenant_modules.metadata.source=paid_subscription → admin grant returns paid_entitlement_exists
--   sales_partner paid_subscription → admin_assign returns paid_subscription_exists (existing V21)

-- G) Expiry enforcement projection
--   grant with expires_at in past → expires_at_in_past
--   grant lifetime=true + expires_at set → lifetime_and_expiry_conflict
--   revoke → status=revoked and admin_manual module licensed=false

-- H) Capacity snapshot unchanged on apply alone
--   select included_licenses, purchased_licenses from organization_domain_license_pool
--     where organization_id = '32d748eb-9a66-4174-a416-18a813610d3e';
--   expect unchanged 1 / 2 until explicit authorized call
;