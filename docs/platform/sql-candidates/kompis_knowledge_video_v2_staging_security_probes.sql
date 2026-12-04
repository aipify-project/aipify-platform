-- Kompis Knowledge Video V2 — Staging security probes (read/deny assertions)
-- STATUS: NOT APPLIED as a migration. Run manually AFTER Staging YES apply of
--   20261204220000_kompis_knowledge_video_admin_v2_security.sql
-- Environment: Staging only (auedugihkduoaikfusqe). No Production. No storage create.
-- These probes document expected fail-closed behaviour. Replace session JWTs with
-- Staging synthetic principals before execution.

-- Preconditions (operator):
-- 1) V2 candidate applied on Staging.
-- 2) Seed ONLY temporary Staging fixtures via platform-admin session, then delete.
-- 3) Never promote fixtures to Production.

-- ---------------------------------------------------------------------------
-- Probe A — Effective grants (helpers deny client EXECUTE)
-- Expect: has_function_privilege(..., 'execute') = false for authenticated
-- ---------------------------------------------------------------------------
-- select
--   p.proname,
--   has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in (
--     '_kompis_knowledge_video_row',
--     '_kompis_knowledge_video_require_platform_admin',
--     '_kompis_knowledge_video_resolve_caller',
--     '_kompis_knowledge_video_row_eligible',
--     '_kompis_knowledge_video_authoritative_locales',
--     '_kompis_knowledge_video_locale_ok'
--   );
-- EXPECT: auth_exec = false for all.

-- ---------------------------------------------------------------------------
-- Probe B — RLS + table grants
-- Expect: authenticated cannot SELECT tables; relrowsecurity = true
-- ---------------------------------------------------------------------------
-- select c.relname, c.relrowsecurity, has_table_privilege('authenticated', c.oid, 'select') as auth_select
-- from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public'
--   and c.relname in ('kompis_knowledge_videos', 'kompis_knowledge_video_audit');
-- EXPECT: relrowsecurity true, auth_select false.

-- ---------------------------------------------------------------------------
-- Probe C — Ordinary APP customer cannot request platform scope
-- Session: APP owner JWT (no platform_admins row)
-- ---------------------------------------------------------------------------
-- select public.list_kompis_knowledge_videos_authorized('en', null, null);
-- EXPECT: only rows with audience app_customer (never platform_admin / platform_support /
--   growth_partner). Caller cannot pass a workspace argument — V1 signature dropped.

-- ---------------------------------------------------------------------------
-- Probe D — Growth Partner cannot request support scope
-- Session: growth_partner_portal_members JWT
-- ---------------------------------------------------------------------------
-- select public.list_kompis_knowledge_videos_authorized('en', null, null);
-- EXPECT: only growth_partner audience rows. No platform_support / platform_admin rows.

-- ---------------------------------------------------------------------------
-- Probe E — Merchant seller cannot retrieve Growth Partner videos
-- Session: csp_partner_profiles active JWT
-- ---------------------------------------------------------------------------
-- select public.list_kompis_knowledge_videos_authorized('en', null, null);
-- EXPECT: exception merchant_excluded (or equivalent deny). No Growth/internal rows.

-- ---------------------------------------------------------------------------
-- Probe F — Unauthorized video ID returns no metadata
-- Session: APP JWT; random uuid not owned / not eligible
-- ---------------------------------------------------------------------------
-- select public.get_kompis_knowledge_video('00000000-0000-4000-8000-000000000099'::uuid, 'en', null, null);
-- EXPECT: null (no title/status/storage_path leak).

-- ---------------------------------------------------------------------------
-- Probe G — Draft and archived videos denied on consumer get/list
-- Session: APP JWT after admin created draft + archived fixtures with app_customer audience
-- ---------------------------------------------------------------------------
-- select public.get_kompis_knowledge_video('<draft_id>'::uuid, 'en', array['kompis_web'], array['install']);
-- select public.get_kompis_knowledge_video('<archived_id>'::uuid, 'en', array['kompis_web'], array['install']);
-- EXPECT: null for both. list_kompis_knowledge_videos_authorized must not include them.

-- ---------------------------------------------------------------------------
-- Probe H — Direct RPC bypass of public publication denied
-- Session: platform admin JWT
-- ---------------------------------------------------------------------------
-- select public.record_kompis_knowledge_video_action(jsonb_build_object(
--   'action', 'publish_public',
--   'id', '<preview_or_draft_id>',
--   'audiences', jsonb_build_array('app_customer'),
--   'public_publish_approved', false
-- ));
-- EXPECT: exception public_approval_required.

-- ---------------------------------------------------------------------------
-- Probe I — Private storage authorization remains fail-closed
-- Session: any authorized consumer with published_internal upload_mp4 row
-- ---------------------------------------------------------------------------
-- Application layer: POST /api/platform-kompis-knowledge-video/signed-playback
-- EXPECT: authorized path metadata only; signedUrl null; mintPendingStorageYes true;
--   no public bucket URL. Storage bucket creation is a separate YES (not this pack).

-- Cleanup: delete Staging fixture rows + audit events after probes.
