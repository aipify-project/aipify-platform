-- ROLLBACK candidate for 20261218013000_csp_sync_academy_studio_to_seller_catalog_v1.sql
-- Does not delete csp_academy_courses rows or historical attempts/certifications.

drop function if exists public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean);
drop function if exists public.csp_unpublish_seller_catalog_course(text);

alter table public.academy_studio_courses
  drop column if exists csp_course_id,
  drop column if exists csp_course_key,
  drop column if exists csp_product_key,
  drop column if exists csp_issuer_kind,
  drop column if exists csp_issuer_organization_id;
