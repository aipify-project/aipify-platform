-- PREPARED ONLY — do not apply support_template_locale_correction_v1.sql
-- Token: YES_SUPPORT_TEMPLATE_LOCALE_CORRECTION_V2
-- Production evidence 2026-11-30, template_key help_with_logging_in:
--   en v1 active, English name/subject/body
--   no v1 inactive, English name/subject/body
--   no v2 active, English name/subject/body
-- Staging: en v2 active English; no v1 inactive English. This statement matches 0 Staging rows.
-- Effect: archive the active Norwegian-tagged English row. No delete. No body rewrite.
-- No new Norwegian translation. English active row stays.
-- Environment must be named in the YES. This file is not a Production authorization by itself.

begin;

update public.platform_support_reply_templates t
set is_active = false
where t.template_key = 'help_with_logging_in'
  and t.locale = 'no'
  and t.is_active = true
  and t.name = 'Help with logging in'
  and t.subject like 'Help with logging in%'
  and left(t.body_text, 80) like 'Hi {{customer_name}},%'
  and exists (
    select 1
    from public.platform_support_reply_templates e
    where e.template_key = t.template_key
      and e.locale = 'en'
      and e.is_active = true
  );

select 'PREPARED_ONLY_support_template_locale_correction_v2' as draft_marker;

commit;
