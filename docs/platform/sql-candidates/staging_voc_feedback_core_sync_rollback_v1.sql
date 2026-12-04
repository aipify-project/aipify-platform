-- AIPIFY Staging VOC Feedback Core Sync — ROLLBACK (non-destructive recovery)
-- Status: prepared with YES pack · execute only on owner rollback YES
-- Target: staging:auedugihkduoaikfusqe
--
-- NON-DESTRUCTIVE: preserves voc_feedback_submissions, voc_product_initiatives,
-- and voc_feedback_audit_logs rows and table definitions.
-- Does NOT DROP TABLE. Does NOT delete history.
--
-- Recovers by removing/revoking RPC + helper functions installed by this pack
-- so APP/Platform can no longer call them until a new apply YES.
-- Does NOT touch companies, platform_admins, _app_resolve_customer_tenant_for_auth,
-- presence notification stack, or unrelated tables.

revoke all on function public.submit_voc_feedback(jsonb) from public, anon, authenticated;
revoke all on function public.get_customer_voc_feedback_history() from public, anon, authenticated;
revoke all on function public.get_voc_feedback_center(jsonb) from public, anon, authenticated;
revoke all on function public.record_voc_feedback_action(jsonb) from public, anon, authenticated;
revoke all on function public.get_voc_global_insights() from public, anon, authenticated;
revoke all on function public.record_voc_product_initiative(jsonb) from public, anon, authenticated;
revoke all on function public._voc273_build_feedback_row(uuid, boolean) from public, anon, authenticated;
revoke all on function public._voc273_log_audit(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public._voc273_log_audit(uuid, text, text) from public, anon, authenticated;
revoke all on function public._voc273_customer_status(text) from public, anon, authenticated;
revoke all on function public._voc273_require_super_admin() from public, anon, authenticated;
revoke all on function public._voc273_require_platform_admin() from public, anon, authenticated;

drop function if exists public.submit_voc_feedback(jsonb);
drop function if exists public.get_customer_voc_feedback_history();
drop function if exists public.get_voc_feedback_center(jsonb);
drop function if exists public.record_voc_feedback_action(jsonb);
drop function if exists public.get_voc_global_insights();
drop function if exists public.record_voc_product_initiative(jsonb);
drop function if exists public._voc273_build_feedback_row(uuid, boolean);
drop function if exists public._voc273_log_audit(uuid, text, text, jsonb);
drop function if exists public._voc273_log_audit(uuid, text, text);
drop function if exists public._voc273_customer_status(text);
drop function if exists public._voc273_require_super_admin();
drop function if exists public._voc273_require_platform_admin();

-- Tables and all VOC data intentionally retained.
