-- PREPARED_ONLY — rollback for Staging fixture owner Auth identity restore V1
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_IDENTITY_RESTORE_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Deletes only the restored email identity for the authorized fixture owner.
-- Does not delete the unrelated existing Staging identity.
-- Does not change products, rates, terms, membership, or passwords.
-- Restores empty Auth provider metadata only when it still matches the restore shape.

delete from auth.identities
 where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
   and provider = 'email'
   and provider_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3';

update auth.users
   set raw_app_meta_data = '{}'::jsonb,
       updated_at = now()
 where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
   and raw_app_meta_data->>'provider' = 'email'
   and raw_app_meta_data->'providers' = '["email"]'::jsonb
   and (
     select count(*) from jsonb_object_keys(raw_app_meta_data)
   ) = 2;

select jsonb_build_object(
  'fixture_owner_identity_count', (
    select count(*) from auth.identities
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'unrelated_identity_preserved', (
    select count(*) from auth.identities
     where user_id = '4279c5f6-a24f-423f-81fa-fe5f01c9a01e'
  )
) as rollback_postcheck;
