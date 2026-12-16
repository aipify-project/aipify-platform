-- ROLLBACK — admin_commercial_product_chk_expansion_v1
-- Restores product_chk and module key mapper to pre-expansion surface.
-- Nondestructive for existing entitlement rows outside the original three keys
-- only if no expanded-key rows were inserted; otherwise revoke those first.

begin;

alter table public.admin_commercial_product_entitlements
  drop constraint if exists admin_commercial_product_entitlements_product_chk;

alter table public.admin_commercial_product_entitlements
  add constraint admin_commercial_product_entitlements_product_chk
  check (
    product_key = any (
      array['kompis_web', 'website_kompis', 'kompis_bedrift']::text[]
    )
  );

create or replace function public._admin_commercial_module_key(p_product_key text)
returns text
language sql
immutable
as $function$
  select case lower(trim(coalesce(p_product_key, '')))
    when 'kompis_web' then 'website_kompis'
    when 'website_kompis' then 'website_kompis'
    when 'kompis_bedrift' then 'kompis_bedrift'
    else null
  end;
$function$;

commit;
