-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1 (grants step)
-- Apply AFTER admin_provision_design_pack_site_entitlement_v1.sql
-- Environment: Staging auedugihkduoaikfusqe first

begin;

revoke all on table public.admin_commercial_site_entitlements from public, anon, authenticated;
grant select, insert, update on table public.admin_commercial_site_entitlements to service_role;

revoke all on function public._design_pack_site_install_belongs_to_org(uuid, uuid) from public, anon, authenticated;
grant execute on function public._design_pack_site_install_belongs_to_org(uuid, uuid) to service_role;

revoke all on function public._design_pack_org_has_active_kompis_web(uuid) from public, anon, authenticated;
grant execute on function public._design_pack_org_has_active_kompis_web(uuid) to service_role;

revoke all on function public.admin_provision_design_pack_site_entitlement(uuid, uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_provision_design_pack_site_entitlement(uuid, uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.admin_provision_design_pack_site_entitlement(uuid, uuid, text, text, text, text, boolean) to service_role;

revoke all on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean) to authenticated;
grant execute on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean) to service_role;

revoke all on function public.list_design_pack_site_entitlements(uuid) from public, anon, authenticated;
grant execute on function public.list_design_pack_site_entitlements(uuid) to authenticated;
grant execute on function public.list_design_pack_site_entitlements(uuid) to service_role;

commit;
