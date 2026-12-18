-- RO verify after cleanup — expect zero rows for the five numbers; UnoNight present.
select
  (select count(*) from public.customers where customer_number in (
    'AIP-000043','AIP-000044','AIP-000046','AIP-000047','AIP-000048'
  ))::int as remaining_cleanup_targets,
  (select count(*) from public.customers where customer_number = 'AIP-000001')::int as unonight_present,
  (select count(*) from auth.users where lower(email) = 'svein@bedriftsystem.no')::int as svein_auth_preserved,
  (select count(*) from public.growth_partner_app_profiles g
     join public.customers c on c.id = g.organization_id
     where c.customer_number in (
       'AIP-000043','AIP-000044','AIP-000046','AIP-000047','AIP-000048'
     ))::int as remaining_gp_profiles;
