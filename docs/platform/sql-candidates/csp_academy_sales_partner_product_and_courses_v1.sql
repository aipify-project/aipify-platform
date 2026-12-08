-- CSP Academy — sales_partner product + unpublished course rows (ALL THREE tracks).
-- STATUS: APPLY_BLOCKED_UNTIL_OWNER_YES
-- Environment: Staging first, then Production only after separate YES.
-- Does NOT publish question banks. Does NOT flip certificationLive in APP.
-- Rollback: see csp_academy_sales_partner_product_and_courses_v1_rollback.sql

begin;

-- 1) Ensure sales_partner product exists in CSP catalog (idempotent).
insert into public.csp_sales_products (product_key, fixed_commission_amount, currency, published)
select 'sales_partner', 0, 'NOK', false
where not exists (
  select 1 from public.csp_sales_products where product_key = 'sales_partner'
);

-- 2) Unpublished academy courses (draft banks only until publication YES).
insert into public.csp_academy_courses (product_id, course_key, published, pass_score)
select p.id, 'kompis_bedrift_v1', false, 80
from public.csp_sales_products p
where p.product_key = 'kompis_bedrift'
on conflict (course_key) do nothing;

insert into public.csp_academy_courses (product_id, course_key, published, pass_score)
select p.id, 'sales_partner_v1', false, 80
from public.csp_sales_products p
where p.product_key = 'sales_partner'
on conflict (course_key) do nothing;

-- Web course already seeded historically as kompis_web_v1 — do not alter published state here.

commit;
