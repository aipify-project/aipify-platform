-- PREPARED_ONLY — rollback for Staging fixture owner Auth token NULL repair V1
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_TOKEN_NULL_REPAIR_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Restores NULL only on the four token columns that were NULL before repair,
-- and only when they are still empty strings.
-- Does not change password, identity, membership, products, rates, or terms.
-- Does not modify unrelated Auth users.

update auth.users
   set confirmation_token = case when confirmation_token = '' then null else confirmation_token end,
       recovery_token = case when recovery_token = '' then null else recovery_token end,
       email_change = case when email_change = '' then null else email_change end,
       email_change_token_new = case when email_change_token_new = '' then null else email_change_token_new end,
       updated_at = now()
 where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3';

select jsonb_build_object(
  'fixture_token_nulls', (
    select jsonb_build_object(
      'confirmation_token', confirmation_token is null,
      'recovery_token', recovery_token is null,
      'email_change', email_change is null,
      'email_change_token_new', email_change_token_new is null
    )
    from auth.users
    where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'fixture_owner_identity_count', (
    select count(*) from auth.identities
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  )
) as token_repair_rollback_postcheck;
