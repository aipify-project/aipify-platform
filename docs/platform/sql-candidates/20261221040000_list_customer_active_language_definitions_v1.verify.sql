-- READ-ONLY VERIFY — list_customer_active_language_definitions_v1
-- Safe when the language table is absent: counts stay 0 and german stays false.
-- Dynamic SQL avoids parse-time references to a missing table.
with catalog as (
  select exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'platform_language_definitions'
      and c.relkind = 'r'
  ) as language_definitions_present
)
select
  to_regprocedure('public.list_customer_active_language_definitions()') is not null
    as list_rpc_present,
  catalog.language_definitions_present,
  case
    when not catalog.language_definitions_present then 0
    else coalesce((
      xpath(
        '/row/count/text()',
        query_to_xml(
          'select count(*)::int as count from public.platform_language_definitions d where d.status = ''published'' and d.customer_active = true',
          true,
          false,
          ''
        )
      )
    )[1]::text::int, 0)
  end as published_customer_active_count,
  case
    when not catalog.language_definitions_present then false
    else coalesce((
      xpath(
        '/row/exists/text()',
        query_to_xml(
          'select exists (select 1 from public.platform_language_definitions d where d.locale_id = ''de'' and d.status = ''published'' and d.customer_active = true) as exists',
          true,
          false,
          ''
        )
      )
    )[1]::text::boolean, false)
  end as german_customer_active
from catalog;
