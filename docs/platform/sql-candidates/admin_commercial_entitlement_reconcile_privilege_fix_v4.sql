-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_ADMIN_COMMERCIAL_ENTITLEMENT_RECONCILE_PRIVILEGE_FIX_V4
-- Environment: Staging first — auedugihkduoaikfusqe
-- Forbidden without separate Production YES: qbcqoixhrvhnuwphefvw
--
-- Defect: _admin_commercial_reconcile_expired_active_entitlements was GRANTed
-- EXECUTE to authenticated. As SECURITY DEFINER, any authenticated tenant could
-- call it with another organization's id and mutate entitlements.
--
-- Fix: revoke from public/anon/authenticated. Keep callable only from
-- SECURITY DEFINER owner path inside admin_provision_product_entitlement
-- (platform_admin gated). Optional service_role for controlled Staging harness.

begin;

revoke all on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  from public, anon, authenticated;

-- Do not re-grant to authenticated. Owner of admin_provision (security definer)
-- retains internal execute. service_role may call for Staging verify only.
grant execute on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text)
  to service_role;

comment on function public._admin_commercial_reconcile_expired_active_entitlements(uuid, text) is
  'INTERNAL: expire stale active entitlements before re-grant. Not callable by ordinary authenticated tenants. Invoked only from platform-admin-gated admin_provision_product_entitlement.';

commit;
