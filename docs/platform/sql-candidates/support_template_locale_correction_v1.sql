-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_V1_SUPPORT_TEMPLATE_LOCALE_CORRECTION
-- Environment: Production Core qbcqoixhrvhnuwphefvw
--
-- PURPOSE
-- Correct misclassified reply-template locale metadata.
-- Observed: template_key=help_with_logging_in stored as locale='no' while name/subject/body are English.
-- Filtering uses persisted locale key (correct). UI must not infer language from title.
-- This candidate reclassifies the active English content to locale='en' and archives the
-- obsolete no-locale English rows for the same key. Historical versions remain (archived).
--
-- PREFLIGHT (read-only evidence 2026-11-30)
--   locale en active: 1 (Error report received)
--   locale no active includes: Help with logging in (misclassified)
--   select template_key, locale, name, is_active, version
--   from public.platform_support_reply_templates
--   where template_key = 'help_with_logging_in'
--   order by version;
--
-- BOUNDED EFFECT
-- 1) Insert new active en version for help_with_logging_in (copy from current active no row)
-- 2) Mark previous active no row is_active=false (archive via inactive; preserve version history)
-- Does not delete rows. Does not rewrite Norwegian starter content.

-- Archive misclassified active Norwegian-locale English template
update public.platform_support_reply_templates
set is_active = false
where template_key = 'help_with_logging_in'
  and locale = 'no'
  and is_active = true;

-- Promote English content under locale=en (new version)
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
  and t.version = (
    select max(v.version)
    from public.platform_support_reply_templates v
    where v.template_key = 'help_with_logging_in' and v.locale = 'no'
  )
  and not exists (
    select 1 from public.platform_support_reply_templates e
    where e.template_key = 'help_with_logging_in'
      and e.locale = 'en'
      and e.is_active = true
  );

-- POSTFLIGHT
--   select locale, count(*) filter (where is_active) from platform_support_reply_templates group by locale;
--   English filter must include Help with logging in; Norwegian filter must not.
-- ROLLBACK: separate YES restoring locale='no' active row if owner rejects.
;