-- NON-DESTRUCTIVE RECOVERY — Kompis Knowledge Video SQL V3.1
-- Sealed recovery companion. Does NOT drop tables, rows, or audit history.
-- Prefer environment gates first (see Production YES PACK recovery section).
--
-- Effect when applied with exact owner YES for recovery only:
-- - Revoke authenticated EXECUTE on admin list/action RPCs (fail closed for UI writes)
-- - Leave service_role-only internal filter intact for server code paths that still exist
-- - Leave tables + data intact for later re-grant / re-enable
--
-- Destructive DROP of tables/functions requires a SEPARATE exact owner YES
-- (no sealed destructive DROP ships in this file).

revoke all on function public.list_kompis_knowledge_videos_admin() from public;
revoke all on function public.list_kompis_knowledge_videos_admin() from anon, authenticated;

revoke all on function public.record_kompis_knowledge_video_action(jsonb) from public;
revoke all on function public.record_kompis_knowledge_video_action(jsonb) from anon, authenticated;

revoke all on function public.register_kompis_knowledge_video_storage_path(uuid, text) from public;
revoke all on function public.register_kompis_knowledge_video_storage_path(uuid, text) from anon, authenticated;

-- Tables, audit rows, and _kompis_knowledge_video_filter_internal intentionally retained.

select 'kompis_knowledge_video_v3_1_non_destructive_recovery_complete' as status;
