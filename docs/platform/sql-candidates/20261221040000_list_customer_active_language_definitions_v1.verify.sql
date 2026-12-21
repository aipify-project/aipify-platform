-- READ-ONLY VERIFY — list_customer_active_language_definitions_v1
select
  to_regprocedure('public.list_customer_active_language_definitions()') is not null
    as list_rpc_present,
  to_regclass('public.platform_language_definitions') is not null
    as language_definitions_present,
  (
    select count(*)::int
    from public.platform_language_definitions d
    where d.status = 'published'
      and d.customer_active = true
  ) as published_customer_active_count,
  exists (
    select 1
    from public.platform_language_definitions d
    where d.locale_id = 'de'
      and d.status = 'published'
      and d.customer_active = true
  ) as german_customer_active;
