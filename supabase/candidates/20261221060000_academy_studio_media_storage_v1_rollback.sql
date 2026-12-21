-- ROLLBACK for Academy Studio media storage V1.
-- Leaves the private bucket in place so existing objects are not destroyed.
-- Direct authenticated Storage policies remain absent.

drop policy if exists academy_studio_media_select_authenticated on storage.objects;
drop policy if exists academy_studio_media_insert_authenticated on storage.objects;
drop policy if exists academy_studio_media_update_authenticated on storage.objects;
drop policy if exists academy_studio_media_delete_authenticated on storage.objects;

select 'ROLLBACK_academy_studio_media_storage_v1_bucket_retained' as rollback_status;
