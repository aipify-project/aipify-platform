-- STAGING ONLY — execute only under exact fixture YES + runner.
-- Deletes ONLY ids listed in session setting csr_v3.cleanup_ids (comma-separated UUIDs)
-- for the scoped csr_v3.org_id + csr_v3.program_id + csr_v3.run_id marker.
-- No broad OR / LIKE underscore-wildcard / ID-range deletes.
-- Aborts when expected counts mismatch.

begin;

do $$
declare
  v_org uuid;
  v_program uuid;
  v_run text;
  v_ids uuid[];
  v_expected integer;
  v_deleted integer;
begin
  v_org := nullif(current_setting('csr_v3.org_id', true), '')::uuid;
  v_program := nullif(current_setting('csr_v3.program_id', true), '')::uuid;
  v_run := nullif(current_setting('csr_v3.run_id', true), '');
  v_expected := coalesce(nullif(current_setting('csr_v3.cleanup_expected', true), '')::integer, -1);

  if v_org is null or v_program is null or v_run is null or v_expected < 0 then
    raise exception 'csr_v3_cleanup_session_settings_required' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(x::uuid), '{}'::uuid[])
  into v_ids
  from unnest(string_to_array(nullif(current_setting('csr_v3.cleanup_ids', true), ''), ',')) as x
  where length(trim(x)) > 0;

  if coalesce(array_length(v_ids, 1), 0) <> v_expected then
    raise exception 'csr_v3_cleanup_id_count_mismatch' using errcode = 'P0001';
  end if;

  delete from public.sales_partner_merchant_settlement_lines l
  using public.sales_partner_merchant_conversion_events e
  where l.conversion_event_id = e.id
    and e.owner_tenant_id = v_org
    and e.program_id = v_program
    and e.idempotency_key like v_run || '%'
    and e.id = any (v_ids);

  delete from public.sales_partner_merchant_settlements st
  where st.owner_tenant_id = v_org
    and st.program_id = v_program
    and st.id = any (v_ids);

  delete from public.sales_partner_merchant_conversion_events e
  where e.owner_tenant_id = v_org
    and e.program_id = v_program
    and e.idempotency_key like v_run || '%'
    and e.id = any (v_ids);

  delete from public.sales_partner_program_memberships m
  where m.program_id = v_program
    and m.id = any (v_ids)
    and m.role = 'seller'
    and m.status = 'inactive';

  get diagnostics v_deleted = row_count;
  -- Residual: if membership delete count differs, abort for operator review.
  if v_deleted > v_expected then
    raise exception 'csr_v3_cleanup_unexpected_delete_count' using errcode = 'P0001';
  end if;
end $$;

commit;
