-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- ROLLBACK for production_p0_canonical_locale_content_v1.sql
-- Marks migrated locale rows approved=false for the 11 P0 keys (does not delete rows).
-- Does not touch unrelated products or customer data.

update public.csp_product_locale_copy c
set approved = false, updated_at = now()
from public.csp_sales_products p
where c.product_id = p.id
  and p.product_key in (
    'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
    'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
    'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
  );

select 'PREPARED_ONLY_production_p0_canonical_locale_content_v1_rollback' as rollback_status;
