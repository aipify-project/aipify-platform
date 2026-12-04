-- DESTRUCTIVE PURGE — REQUIRES SEPARATE EXACT OWNER YES
-- Token (example): YES_KOMPIS_KNOWLEDGE_VIDEO_STORAGE_DESTRUCTIVE_PURGE_<ENV>
--
-- Deletes all objects in kompis-knowledge-videos and removes the bucket.
-- Does NOT run as part of ordinary storage rollback.
-- Does NOT delete public.kompis_knowledge_videos / audit rows (Core data separate).
-- STOP unless owner quoted this file path + SHA256 + environment in an exact YES.

-- delete from storage.objects where bucket_id = 'kompis-knowledge-videos';
-- delete from storage.buckets where id = 'kompis-knowledge-videos';

select 'kompis_knowledge_video_storage_destructive_purge_not_executed_without_yes' as status;
