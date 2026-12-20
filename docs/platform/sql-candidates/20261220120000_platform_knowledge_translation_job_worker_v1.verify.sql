-- READ ONLY verify for translation job worker RPCs.
select
  to_regprocedure('public.get_platform_knowledge_translation_job(uuid)') is not null as get_job,
  to_regprocedure('public.start_platform_knowledge_translation_job(uuid)') is not null as start_job,
  to_regprocedure('public.record_platform_knowledge_translation_unit(jsonb)') is not null as record_unit,
  to_regclass('public.platform_knowledge_translation_jobs') is not null as jobs_table,
  to_regclass('public.platform_knowledge_translation_units') is not null as units_table;
