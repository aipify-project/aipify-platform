-- Rollback / recovery for csp_academy_sales_partner_product_and_courses_v1.sql
-- STATUS: APPLY_BLOCKED_UNTIL_OWNER_YES
-- Nondestructive preference: unpublish courses; only delete rows created by this pack if unused.
-- NEVER delete kompis_web_v1 or historical attempts/certificates.

begin;

update public.csp_academy_courses
set published = false
where course_key in ('kompis_bedrift_v1', 'sales_partner_v1');

-- Optional hard remove only when no attempts/certifications reference the course:
-- delete from public.csp_academy_courses c
-- where c.course_key in ('kompis_bedrift_v1', 'sales_partner_v1')
--   and not exists (select 1 from public.csp_academy_attempts a where a.course_id = c.id);

-- Do not delete csp_sales_products.sales_partner if any attribution/links exist.

commit;
