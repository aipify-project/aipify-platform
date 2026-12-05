-- STAGING ONLY — execute only under exact fixture YES + runner.
-- AIPIFY_SCC_COMPANY_SELLER_RESULTS_CORE_V3 seed
-- Requires session settings set by authorized runner (no post-hash UUID edits):
--   csr_v3.org_id, csr_v3.program_id, csr_v3.run_id, csr_v3.seller_count
-- Collision policy: ABORT (no ON CONFLICT DO NOTHING hiding foreign rows).
-- Sellers inserted as status=inactive (do not consume active seat capacity).
-- Production qbcqoixhrvhnuwphefvw forbidden.

begin;

do $$
declare
  v_org uuid;
  v_program uuid;
  v_run text;
  v_count integer;
  v_mid uuid;
  v_uid uuid;
  i integer;
begin
  begin
    v_org := nullif(current_setting('csr_v3.org_id', true), '')::uuid;
    v_program := nullif(current_setting('csr_v3.program_id', true), '')::uuid;
    v_run := nullif(current_setting('csr_v3.run_id', true), '');
    v_count := coalesce(nullif(current_setting('csr_v3.seller_count', true), '')::integer, 0);
  exception when others then
    raise exception 'csr_v3_seed_session_settings_required' using errcode = 'P0001';
  end;

  if v_org is null or v_program is null or v_run is null or v_count <= 0 then
    raise exception 'csr_v3_seed_session_settings_required' using errcode = 'P0001';
  end if;
  if v_run not like 'csr_v3_%' then
    raise exception 'csr_v3_seed_run_marker_invalid' using errcode = 'P0001';
  end if;

  -- Collision abort: refuse if marker already present for this tenant/program.
  if exists (
    select 1
    from public.sales_partner_merchant_conversion_events e
    where e.owner_tenant_id = v_org
      and e.program_id = v_program
      and e.idempotency_key like v_run || '%'
  ) then
    raise exception 'csr_v3_seed_collision_abort' using errcode = 'P0001';
  end if;

  for i in 1..v_count loop
    v_mid := gen_random_uuid();
    v_uid := gen_random_uuid();
    insert into public.sales_partner_program_memberships (
      id, program_id, seller_user_id, role, status, created_at, updated_at
    ) values (
      v_mid, v_program, v_uid, 'seller', 'inactive', now(), now()
    );
    -- Track created ids in a run-scoped notes channel via conversion marker row pattern:
    -- runner must record returned ids; SQL alone cannot persist a temp table across sessions.
    perform set_config('csr_v3.last_membership_' || i::text, v_mid::text, true);
  end loop;

  -- Minimal economic fixtures on first three memberships (runner binds ids).
  -- Actual inserts of conversion events are performed by the authorized runner after
  -- collecting membership ids — this seed creates memberships only to avoid illegal ledger state.
end $$;

commit;
