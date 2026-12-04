-- AIPIFY Staging VOC Feedback Core Sync — ROLLBACK (non-destructive recovery)
-- Status: prepared with YES pack · execute only on owner rollback YES
-- Target: staging:auedugihkduoaikfusqe
--
-- Drops only objects installed by staging_voc_feedback_core_sync_base_v1 + company_align.
-- Does NOT touch companies, platform_admins, _app_resolve_customer_tenant_for_auth,
-- presence notification stack, or unrelated tables.
-- Safe if objects missing (IF EXISTS).

revoke all on function public.submit_voc_feedback(jsonb) from public, anon, authenticated;
revoke all on function public.get_customer_voc_feedback_history() from public, anon, authenticated;
revoke all on function public.get_voc_feedback_center(jsonb) from public, anon, authenticated;
revoke all on function public.record_voc_feedback_action(jsonb) from public, anon, authenticated;
revoke all on function public.get_voc_global_insights() from public, anon, authenticated;
revoke all on function public.record_voc_product_initiative(jsonb) from public, anon, authenticated;

drop function if exists public.submit_voc_feedback(jsonb);
drop function if exists public.get_customer_voc_feedback_history();
drop function if exists public.get_voc_feedback_center(jsonb);
drop function if exists public.record_voc_feedback_action(jsonb);
drop function if exists public.get_voc_global_insights();
drop function if exists public.record_voc_product_initiative(jsonb);
drop function if exists public._voc273_build_feedback_row(uuid, boolean);
drop function if exists public._voc273_log_audit(uuid, text, text, jsonb);
-- Default-arg overloads if present:
drop function if exists public._voc273_log_audit(uuid, text, text);
drop function if exists public._voc273_customer_status(text);
drop function if exists public._voc273_require_super_admin();
drop function if exists public._voc273_require_platform_admin();

drop table if exists public.voc_feedback_audit_logs;
drop table if exists public.voc_product_initiatives;
drop table if exists public.voc_feedback_submissions;
