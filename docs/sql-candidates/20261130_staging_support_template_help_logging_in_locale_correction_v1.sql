-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_SUPPORT_TEMPLATE_HELP_LOGGING_IN_LOCALE_CORRECTION_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw
-- Task: AIPIFY_AGENT_1_STAGING_CORE_DEPENDENCY_PARITY_V1
--
-- PURPOSE
-- Rehearse locale correction for help_with_logging_in on Staging after the
-- synthetic fixture (YES_STAGING_SUPPORT_TEMPLATE_HELP_LOGGING_IN_FIXTURE_V1)
-- is installed. Mirrors Production candidate
-- docs/platform/sql-candidates/support_template_locale_correction_v1.sql
-- without touching Production and without email.
--
-- PREREQUISITE
-- Fixture active no-locale English row present (STAGING_FIXTURE: prefix).
--
-- BOUNDED EFFECT
-- 1) Archive active locale='no' row (is_active=false)
-- 2) Insert new active locale='en' version copying synthetic fixture content
-- No deletes. No Norwegian starter rewrite. No email.
--
-- PREFLIGHT
--   select locale, is_active, version, left(body_text, 20)
--   from public.platform_support_reply_templates
--   where template_key='help_with_logging_in' order by version;
-- Expect before: active no with STAGING_FIXTURE; no active en.

update public.platform_support_reply_templates
set is_active = false
where template_key = 'help_with_logging_in'
  and locale = 'no'
  and is_active = true
  and body_text like 'STAGING_FIXTURE:%';

insert into public.platform_support_reply_templates (
  template_key, version, name, category, locale, subject, body_text,
  allowed_variables, is_active, is_starter, created_by, created_at
)
select
  t.template_key,
  coalesce((
    select max(x.version) + 1
    from public.platform_support_reply_templates x
    where x.template_key = t.template_key and x.locale = 'en'
  ), t.version + 1),
  t.name,
  t.category,
  'en',
  t.subject,
  t.body_text,
  t.allowed_variables,
  true,
  false,
  t.created_by,
  now()
from public.platform_support_reply_templates t
where t.template_key = 'help_with_logging_in'
  and t.locale = 'no'
  and t.body_text like 'STAGING_FIXTURE:%'
  and t.version = (
    select max(v.version)
    from public.platform_support_reply_templates v
    where v.template_key = 'help_with_logging_in'
      and v.locale = 'no'
      and v.body_text like 'STAGING_FIXTURE:%'
  )
  and not exists (
    select 1 from public.platform_support_reply_templates e
    where e.template_key = 'help_with_logging_in'
      and e.locale = 'en'
      and e.is_active = true
  );

-- POSTFLIGHT
--   English filter includes Help with logging in (locale=en, is_active=true)
--   Norwegian filter does not include active help_with_logging_in
-- ROLLBACK (separate YES): reactivate archived no row; deactivate en fixture row.
;
