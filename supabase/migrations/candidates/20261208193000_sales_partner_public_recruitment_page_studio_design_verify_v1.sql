-- VERIFY after apply of 20261208193000_sales_partner_public_recruitment_page_studio_design_v1
-- Expect: function exists; pg_get_functiondef contains 'design' and '_studio'.

select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  (pg_get_functiondef(p.oid) like '%_studio%') as has_studio_path,
  (pg_get_functiondef(p.oid) like '%design%') as has_design_key
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'get_public_sales_partner_recruitment_landing';
