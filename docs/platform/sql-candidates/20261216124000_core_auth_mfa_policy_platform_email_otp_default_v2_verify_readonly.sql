-- READ ONLY verify — AIPIFY_CORE_AUTHENTICATION_OWNER_POLICY_V2
-- Confirm function bodies reflect email-OTP default for platform admins.

select
  p.proname,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('user_requires_two_factor', 'get_two_factor_status')
order by p.proname;

-- Expect: user_requires_two_factor returns false for _tfa_is_platform_admin branch
-- Expect: get_two_factor_status sets v_needs_verification := false when v_is_platform
