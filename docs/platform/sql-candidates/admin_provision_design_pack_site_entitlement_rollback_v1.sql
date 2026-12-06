-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (rollback / recovery)
-- Token: YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1 (rollback)
-- Target: Staging Core auedugihkduoaikfusqe ONLY
-- Nondestructive relative to customer operational data outside this feature:
--   drops only Design Pack site-entitlement RPCs/table introduced by forward candidate.
-- Does NOT touch Stripe, public checkout gates, Website Kompis Public Chain, or org entitlements.

begin;

drop function if exists public.admin_provision_design_pack_site_entitlement(uuid, uuid, text, text, text, text, boolean);
drop function if exists public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean);
drop function if exists public.list_design_pack_site_entitlements(uuid);
drop table if exists public.admin_commercial_site_entitlements;

commit;
