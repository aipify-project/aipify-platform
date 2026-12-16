-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
select p.product_key, c.locale, c.approved,
       length(c.title) as title_len, length(c.description) as desc_len,
       jsonb_array_length(c.benefits) as benefit_count
from public.csp_product_locale_copy c
join public.csp_sales_products p on p.id = c.product_id
where p.product_key in (
  'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
  'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
  'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
)
order by p.product_key, c.locale;

select count(*) as approved_locale_rows_expected_77
from public.csp_product_locale_copy c
join public.csp_sales_products p on p.id = c.product_id
where c.approved = true
  and p.product_key in (
    'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
    'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
    'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
  );
