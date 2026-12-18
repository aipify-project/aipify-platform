-- PREPARED_ONLY — rollback for Staging fixture owner Auth email V2
-- Token: YES_STAGING_DOC_FIXTURE_OWNER_AUTH_EMAIL_OTP_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Restores the previous fixture owner email on the same user ID and identity.
-- Does not change password, membership, products, rates, or terms.

update auth.users
   set email = 'csp-v6-b-16649acd-2e18-49b8-965d-1cb10c54f6a3@example.com',
       updated_at = now()
 where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
   and lower(email) = 'demo@aipify.ai';

update auth.identities
   set identity_data = coalesce(identity_data, '{}'::jsonb)
         || jsonb_build_object(
              'sub', '16649acd-2e18-49b8-965d-1cb10c54f6a3',
              'email', 'csp-v6-b-16649acd-2e18-49b8-965d-1cb10c54f6a3@example.com',
              'email_verified', true
            ),
       updated_at = now()
 where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
   and provider = 'email'
   and provider_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3';

select jsonb_build_object(
  'fixture_email_restored', (
    select email = 'csp-v6-b-16649acd-2e18-49b8-965d-1cb10c54f6a3@example.com'
      from auth.users
     where id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  ),
  'identity_count', (
    select count(*) from auth.identities
     where user_id = '16649acd-2e18-49b8-965d-1cb10c54f6a3'
  )
) as email_rollback_postcheck;
