-- PLATFORM KOMPIS ANSWER FEEDBACK V1 VERIFY (read-only)

select
  to_regclass('public.platform_kompis_answer_feedback') as table_regclass,
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'record_platform_kompis_answer_feedback'
  ) as rpc_exists;
