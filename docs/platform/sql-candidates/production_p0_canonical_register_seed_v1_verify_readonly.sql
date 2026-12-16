-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
select product_key, sku, master_active, publish_app, publish_sale, category_id
from public.csp_sales_products
where product_key in (
  'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
  'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
  'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee','aipify_voice'
)
order by product_key;

select count(*) as register_eleven_expected_11
from public.csp_sales_products
where product_key in (
  'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
  'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
  'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
);
