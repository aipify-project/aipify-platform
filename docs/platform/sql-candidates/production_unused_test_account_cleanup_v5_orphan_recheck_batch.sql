-- Production cleanup V5: batched leftover orphan FK/non-FK recheck after finalize.
-- Uses the mapped V5 foreign-key and reference-column catalog.
-- Any remaining dependent of leftover companies or leftover parent IDs stops apply.
-- Repeat until orphan_rechecked = true.
-- Not applied. Requires owner YES.

do $orphan$
declare
  r record;
  v_join text;
  v_pk text;
  v_i int;
  v_done int := 0;
  v_extra int;
begin
  if to_regclass('public.aipify_unused_cleanup_v5_meta') is null then
    raise exception 'GUARD FAIL: cleanup V5 prepare has not been applied';
  end if;

  if exists (select 1 from public.customers where id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.organizations where id = '23406714-a07e-46df-a465-7e62c4134bfc')
     or exists (select 1 from public.companies where id in (
          '77bdb851-a213-4b4a-9426-9fdfbe8c1321',
          '91c82947-3e29-4bd1-b9fb-78203e9eab9e'
        ))
     or exists (select 1 from public.users where id = 'b08f60f9-320b-42e3-aecc-42fc24a2c797')
     or exists (select 1 from auth.users where id = 'f010df47-705d-4fd8-84b7-8e4d91f33dae')
     or exists (select 1 from public.growth_partner_app_profiles where id = '3c167b59-06ac-4435-87f9-91aa9db78903') then
    raise exception 'GUARD FAIL: leftover parent row still present before orphan recheck';
  end if;

  if current_setting('session_replication_role') <> 'origin' then
    raise exception 'GUARD FAIL: session_replication_role is not origin';
  end if;

  alter table public.aipify_unused_cleanup_v5_fks
    add column if not exists orphan_rechecked boolean not null default false;
  alter table public.aipify_unused_cleanup_v5_ref_cols
    add column if not exists orphan_rechecked boolean not null default false;
  alter table public.aipify_unused_cleanup_v5_meta
    add column if not exists orphan_rechecked boolean not null default false;

  update public.aipify_unused_cleanup_v5_fks
  set orphan_rechecked = true
  where orphan_rechecked = false
    and not (
      (parent_schema = 'public' and parent_table in (
        'customers', 'organizations', 'companies', 'users', 'growth_partner_app_profiles'
      ))
      or (parent_schema = 'auth' and parent_table = 'users')
    );

  for r in
    select *
    from public.aipify_unused_cleanup_v5_fks
    where orphan_rechecked = false
    order by id
    limit 20
  loop
    v_join := '';
    for v_i in 1..array_length(r.child_columns, 1) loop
      if v_i > 1 then
        v_join := v_join || ' and ';
      end if;
      v_join := v_join || format('c.%I is not null', r.child_columns[v_i]);
    end loop;

    execute format(
      'select count(*)
       from %I.%I c
       where %s
         and (%s)',
      r.child_schema,
      r.child_table,
      v_join,
      (
        select string_agg(
          format(
            'c.%I::text in (select row_id from public.aipify_unused_cleanup_v5_expected_ids where schema_name = %L and table_name = %L)',
            r.child_columns[x.ord],
            r.parent_schema,
            r.parent_table
          ),
          ' or '
        )
        from generate_subscripts(r.child_columns, 1) as x(ord)
      )
    ) into v_extra;

    if v_extra <> 0 then
      raise exception 'GUARD FAIL: leftover parent orphan remains after finalize: %.% -> %.%',
        r.child_schema, r.child_table, r.parent_schema, r.parent_table;
    end if;

    update public.aipify_unused_cleanup_v5_fks
    set orphan_rechecked = true
    where id = r.id;

    v_done := v_done + 1;
  end loop;

  if v_done = 0 then
    for r in
      select *
      from public.aipify_unused_cleanup_v5_ref_cols
      where orphan_rechecked = false
      order by id
      limit 15
    loop
      execute format(
        'select count(*)
         from %I.%I t
         where t.%I::text in (
           select customer_id::text from public.aipify_unused_cleanup_v5_targets
           union
           select company_id::text from public.aipify_unused_cleanup_v5_companies
           union
           select user_id::text from public.aipify_unused_cleanup_v5_users
           union
           select auth_user_id::text from public.aipify_unused_cleanup_v5_auth
           union
           select row_id from public.aipify_unused_cleanup_v5_expected_ids
           where schema_name = ''public'' and table_name = ''growth_partner_app_profiles''
         )',
        r.schema_name, r.table_name, r.column_name
      ) into v_extra;

      if v_extra <> 0 then
        raise exception 'GUARD FAIL: leftover exclusive reference remains after finalize: %.%.%',
          r.schema_name, r.table_name, r.column_name;
      end if;

      update public.aipify_unused_cleanup_v5_ref_cols
      set orphan_rechecked = true
      where id = r.id;
    end loop;
  end if;

  if not exists (select 1 from public.aipify_unused_cleanup_v5_fks where orphan_rechecked = false)
     and not exists (select 1 from public.aipify_unused_cleanup_v5_ref_cols where orphan_rechecked = false) then
    if not exists (select 1 from auth.users where id = '3ed275a4-37e5-4d28-973f-5fe93979326e')
       or not exists (select 1 from public.companies where id = '6f8b5dac-5ea4-4846-86c9-9eb3b20c4a86')
       or not exists (select 1 from public.users where id = 'aa609aba-673d-4f2d-89b9-8ce247966019') then
      raise exception 'GUARD FAIL: excluded new identity missing during orphan recheck';
    end if;

    update public.aipify_unused_cleanup_v5_meta set orphan_rechecked = true;
  end if;
end;
$orphan$;

select
  (select orphan_rechecked from public.aipify_unused_cleanup_v5_meta) as orphan_rechecked,
  (select count(*) from public.aipify_unused_cleanup_v5_fks where orphan_rechecked = false) as remaining_orphan_fks,
  (select count(*) from public.aipify_unused_cleanup_v5_ref_cols where orphan_rechecked = false) as remaining_orphan_refs;
