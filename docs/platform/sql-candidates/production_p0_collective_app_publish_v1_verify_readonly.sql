-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
select product_key, master_active, publish_app, publish_sale
from public.csp_sales_products
where product_key in (
  'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
  'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
  'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
)
order by product_key;

select
  count(*) filter (where publish_app) as app_published_expected_11,
  count(*) filter (where publish_sale and product_key in ('kompis_web','kompis_bedrift')) as sale_preserved_web_bedrift,
  count(*) filter (where publish_sale and product_key not in ('kompis_web','kompis_bedrift')) as sale_unexpected_other
from public.csp_sales_products
where product_key in (
  'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
  'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
  'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
);
