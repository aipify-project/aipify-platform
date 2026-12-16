-- AIPIFY PROTECTED SQL CANDIDATE
-- admin_commercial_product_chk_expansion_v1
-- Environment: Production Core qbcqoixhrvhnuwphefvw
-- Purpose: Extend admin_commercial_product_entitlements.product_chk and
--          _admin_commercial_module_key / dispatcher so registry add-ons
--          (space packs, storage, booking, rental, extra employee) can be
--          granted administratively through the existing entitlement plane.
-- DO NOT APPLY without owner YES. Zero customer grants in this candidate.

begin;

-- 1) Expand product_chk to match Canonical Product Registry admin-grant candidates
--    (excluding design_pack — remains site-scoped; excluding aipify_voice).
alter table public.admin_commercial_product_entitlements
  drop constraint if exists admin_commercial_product_entitlements_product_chk;

alter table public.admin_commercial_product_entitlements
  add constraint admin_commercial_product_entitlements_product_chk
  check (
    product_key = any (
      array[
        'kompis_web',
        'website_kompis',
        'kompis_bedrift',
        'faq_space_pack',
        'product_space_pack',
        'aipify_storage',
        'aipify_booking',
        'aipify_rental',
        'kompis_bedrift_extra_employee'
      ]::text[]
    )
  );

-- 2) Module key mapper — only keys that project onto tenant_modules
create or replace function public._admin_commercial_module_key(p_product_key text)
returns text
language sql
immutable
as $function$
  select case lower(trim(coalesce(p_product_key, '')))
    when 'kompis_web' then 'website_kompis'
    when 'website_kompis' then 'website_kompis'
    when 'kompis_bedrift' then 'kompis_bedrift'
    when 'faq_space_pack' then 'faq_space_pack'
    when 'product_space_pack' then 'product_space_pack'
    when 'aipify_storage' then 'aipify_storage'
    when 'aipify_booking' then 'aipify_booking'
    when 'aipify_rental' then 'aipify_rental'
    when 'kompis_bedrift_extra_employee' then 'kompis_bedrift'
    -- design_pack intentionally unmapped (site-scoped writer)
    else null
  end;
$function$;

-- NOTE: admin_provision_commercial_entitlement dispatcher must include the new
-- product keys in the product entitlement branch (same call path as kompis_web /
-- kompis_bedrift). Apply a follow-on REPLACE of that function in the same YES
-- if Production body still lists only kompis_web|website_kompis|kompis_bedrift.

commit;
