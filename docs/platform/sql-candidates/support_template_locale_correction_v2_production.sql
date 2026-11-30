-- PREPARED ONLY. Not authorized by the V12 Staging order.
-- Token: YES_SUPPORT_TEMPLATE_LOCALE_CORRECTION_V2_PRODUCTION
-- Environment: Production qbcqoixhrvhnuwphefvw ONLY.
-- Archive one row. No delete. No body, subject, or version rewrite.
-- Row: 9de46ad0-d6ba-45b9-9f0e-c551ef0087c5
--   template_key help_with_logging_in, locale no, version 2, is_active true, English name/subject/body.
-- The active English row c61f3862-6664-4802-bd47-a29f11a6524a stays active.
-- Inactive history e68064f1-e2a4-47a1-9062-af66fd3c7f1f stays inactive.
-- Rollback: set is_active true on 9de46ad0-d6ba-45b9-9f0e-c551ef0087c5 only,
-- and only if no other active no row for the same key exists.

begin;

update public.platform_support_reply_templates
set is_active = false
where id = '9de46ad0-d6ba-45b9-9f0e-c551ef0087c5'
  and template_key = 'help_with_logging_in'
  and locale = 'no'
  and version = 2
  and is_active = true
  and name = 'Help with logging in'
  and subject like 'Help with logging in%'
  and body_text like 'Hi {{customer_name}},%'
  and exists (
    select 1
    from public.platform_support_reply_templates e
    where e.id = 'c61f3862-6664-4802-bd47-a29f11a6524a'
      and e.template_key = 'help_with_logging_in'
      and e.locale = 'en'
      and e.is_active = true
  );

select 'PREPARED_ONLY_support_template_locale_correction_v2_production' as draft_marker;

commit;
