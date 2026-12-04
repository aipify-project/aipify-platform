-- SAFE ROLLBACK — Kompis Knowledge Video Private Storage Executable V1
-- Non-destructive. Does NOT delete storage.objects. Does NOT delete the bucket.
-- Removes write/register surface so new uploads fail closed; existing objects remain.
-- Physical object purge / bucket delete requires a SEPARATE exact owner YES
-- (see kompis_knowledge_video_private_storage_destructive_purge_REQUIRES_YES.sql).

drop function if exists public.register_kompis_knowledge_video_storage_path(uuid, text);

drop policy if exists kompis_knowledge_videos_admin_select on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_insert on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_update on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_delete on storage.objects;
drop policy if exists kompis_knowledge_videos_anon_select on storage.objects;
drop policy if exists kompis_knowledge_videos_public_select on storage.objects;

-- Bucket kompis-knowledge-videos and all objects are intentionally retained.
-- Re-apply executable SQL + policies to restore admin upload surface after recovery.

select 'kompis_knowledge_video_private_storage_safe_rollback_complete' as status;
