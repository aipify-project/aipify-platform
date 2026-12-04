-- ROLLBACK — Kompis Knowledge Video Private Storage Executable V1
-- Staging ONLY when reversing YES_KOMPIS_KNOWLEDGE_VIDEO_PRIVATE_STORAGE_STAGING.
-- Does not touch Production. Does not delete kompis_knowledge_videos rows.
-- Physical object purge (if any) is a separate YES.

drop function if exists public.register_kompis_knowledge_video_storage_path(uuid, text);

drop policy if exists kompis_knowledge_videos_admin_select on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_insert on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_update on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_delete on storage.objects;
drop policy if exists kompis_knowledge_videos_anon_select on storage.objects;
drop policy if exists kompis_knowledge_videos_public_select on storage.objects;

-- Empty then remove bucket (fails if objects remain — intentional).
delete from storage.objects where bucket_id = 'kompis-knowledge-videos';
delete from storage.buckets where id = 'kompis-knowledge-videos';

select 'kompis_knowledge_video_private_storage_executable_v1_rollback_complete' as status;
