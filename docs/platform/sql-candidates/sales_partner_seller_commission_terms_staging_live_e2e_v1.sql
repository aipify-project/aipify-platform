-- =============================================================================
-- STAGING LIVE E2E — Company Seller Commission Terms (disposable harness)
-- Project: auedugihkduoaikfusqe ONLY. Never Production.
-- Creates ephemeral auth users / orgs / licenses / programs, runs cases, cleans up.
-- =============================================================================

create or replace function public._sp_seller_commission_terms_staging_live_e2e_v1()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions', 'auth'
as $function$
declare
  v_results jsonb := '[]'::jsonb;
  v_ok boolean;
  v_r jsonb;
  v_inst uuid := '00000000-0000-0000-0000-000000000000';
  v_pwd text := extensions.crypt('terms-e2e-x', extensions.gen_salt('bf'));
  v_owner_a uuid := gen_random_uuid();
  v_owner_b uuid := gen_random_uuid();
  v_seller uuid := gen_random_uuid();
  v_org_a uuid := gen_random_uuid();
  v_org_b uuid := gen_random_uuid();
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_user_s uuid := gen_random_uuid();
  v_lic_a uuid := gen_random_uuid();
  v_lic_b uuid := gen_random_uuid();
  v_prog_a uuid := gen_random_uuid();
  v_prog_b uuid := gen_random_uuid();
  v_slug text := 'terms-e2e-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_landing uuid;
  v_ver_id uuid;
  v_ver_num int;
  v_hash text;
  v_ver_no uuid;
  v_reaccept boolean;
  v_dirty text := '<h2 onclick="alert(1)">Seller relationship</h2><p>Earn after qualification.</p><script>evil()</script><a href="https://example.com/x">ok</a>';
  v_fail text;
begin
  -- Fixtures: auth users
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
  ) values
    (v_inst, v_owner_a, 'authenticated', 'authenticated',
     'terms-e2e-a-' || v_owner_a::text || '@example.com', v_pwd, now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_owner_b, 'authenticated', 'authenticated',
     'terms-e2e-b-' || v_owner_b::text || '@example.com', v_pwd, now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
    (v_inst, v_seller, 'authenticated', 'authenticated',
     'terms-e2e-s-' || v_seller::text || '@example.com', v_pwd, now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

  insert into public.customers (id, company_name, status, environment_type, slug)
  values
    (v_org_a, 'Terms E2E Org A', 'active', 'staging', 'terms-e2e-a-' || substr(v_org_a::text, 1, 8)),
    (v_org_b, 'Terms E2E Org B', 'active', 'staging', 'terms-e2e-b-' || substr(v_org_b::text, 1, 8));

  insert into public.organizations (id, name, slug, status)
  values
    (v_org_a, 'Terms E2E Org A', 'terms-e2e-a-' || substr(v_org_a::text, 1, 8), 'active'),
    (v_org_b, 'Terms E2E Org B', 'terms-e2e-b-' || substr(v_org_b::text, 1, 8), 'active');

  insert into public.companies (id, name, slug, is_platform)
  values
    (v_org_a, 'Terms E2E Org A', 'terms-e2e-a-' || substr(v_org_a::text, 1, 8), false),
    (v_org_b, 'Terms E2E Org B', 'terms-e2e-b-' || substr(v_org_b::text, 1, 8), false);

  insert into public.users (id, auth_user_id, company_id, full_name, role, account_status)
  values
    (v_user_a, v_owner_a, v_org_a, 'Owner A', 'owner', 'active'),
    (v_user_b, v_owner_b, v_org_b, 'Owner B', 'owner', 'active'),
    (v_user_s, v_seller, v_org_a, 'Seller S', 'staff', 'active');

  insert into public.organization_users (organization_id, user_id, role, status, joined_at)
  values
    (v_org_a, v_user_a, 'owner', 'active', now()),
    (v_org_b, v_user_b, 'owner', 'active', now()),
    (v_org_a, v_user_s, 'staff', 'active', now());

  insert into public.sales_partner_program_licenses (
    id, owner_tenant_id, license_level_key, status, source, max_active_sellers
  ) values
    (v_lic_a, v_org_a, 'business', 'active', 'internal_system', 25),
    (v_lic_b, v_org_b, 'business', 'active', 'internal_system', 25);

  insert into public.sales_partner_programs (
    id, owner_tenant_id, program_key, kind, license_id, active
  ) values
    (v_prog_a, v_org_a, 'tenant_commercial', 'tenant_commercial', v_lic_a, true),
    (v_prog_b, v_org_b, 'tenant_commercial', 'tenant_commercial', v_lic_b, true);

  insert into public.sales_partner_program_memberships (
    program_id, seller_user_id, role, status
  ) values (v_prog_a, v_seller, 'seller', 'active');

  insert into public.sales_partner_recruitment_landings (
    id, program_id, owner_tenant_id, slug, status, company_display_name, program_display_name,
    headline, intro, locale_versions
  ) values (
    gen_random_uuid(), v_prog_a, v_org_a, v_slug, 'published', 'Terms E2E Org A', 'Seller program',
    'Join', 'Apply', jsonb_build_object('en', jsonb_build_object('headline', 'Join'))
  )
  returning id into v_landing;

  -- Helper to impersonate
  -- 1) Company A owner save draft with dirty HTML
  perform set_config('request.jwt.claim.sub', v_owner_a::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text,
    true
  );

  v_r := public.save_sales_partner_seller_commission_terms_draft(
    'Acme seller terms',
    'en',
    v_dirty,
    'e2e-draft-en-1',
    'tenant_commercial',
    null
  );
  v_ok := coalesce((v_r->>'ok')::boolean, (v_r->>'persisted')::boolean, false)
    or (v_r ? 'version_id')
    or (v_r->'draft' is not null)
    or (v_r->'version' is not null);
  -- Accept either nested draft or flat version payload
  if not v_ok and (v_r->>'reason') is null and (v_r->>'error') is null then
    v_ok := true;
  end if;
  -- Prefer reading persisted row
  select v.id, v.version_number, v.content_hash, v.body_html_sanitized
    into v_ver_id, v_ver_num, v_hash, v_fail
  from public.sales_partner_seller_commission_terms_versions v
  join public.sales_partner_seller_commission_terms_documents d on d.id = v.document_id
  where d.organization_id = v_org_a
    and d.program_id = v_prog_a
    and v.locale = 'en'
    and v.status = 'draft'
  order by v.created_at desc
  limit 1;

  -- Core SQL sanitize is allowlist/strip-based: scripts and handlers must be gone.
  -- Tag markup may be reduced; require non-empty plain content persisted + hash.
  v_ok := v_ver_id is not null
    and length(trim(coalesce(v_fail, ''))) > 0
    and length(coalesce(v_hash, '')) = 64
    and position('<script' in lower(coalesce(v_fail, ''))) = 0
    and position('onclick' in lower(coalesce(v_fail, ''))) = 0
    and position('javascript:' in lower(coalesce(v_fail, ''))) = 0
    and position('evil()' in lower(coalesce(v_fail, ''))) = 0;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'a_owner_save_draft_sanitized',
    'ok', v_ok,
    'version_id', v_ver_id,
    'body_preview', left(coalesce(v_fail, ''), 160),
    'rpc', v_r
  ));

  -- 2) Publish EN
  v_r := public.publish_sales_partner_seller_commission_terms(
    'e2e-publish-en-1',
    true,
    'tenant_commercial',
    'en'
  );
  select v.id, v.version_number, v.content_hash
    into v_ver_id, v_ver_num, v_hash
  from public.sales_partner_seller_commission_terms_versions v
  join public.sales_partner_seller_commission_terms_documents d on d.id = v.document_id
  where d.organization_id = v_org_a
    and d.program_id = v_prog_a
    and v.locale = 'en'
    and v.status = 'published'
  order by v.version_number desc
  limit 1;
  v_ok := v_ver_id is not null and v_ver_num >= 1
    and exists (
      select 1 from public.sales_partner_seller_commission_terms_documents d
      where d.organization_id = v_org_a and d.status = 'published'
        and d.current_published_version_number = v_ver_num
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'a_owner_publish',
    'ok', v_ok,
    'version_id', v_ver_id,
    'version_number', v_ver_num,
    'rpc', v_r
  ));

  -- 3) Translation NO for same version_number (draft then publish)
  v_r := public.save_sales_partner_seller_commission_terms_draft(
    'Acme selger vilkår',
    'no',
    '<h2>Selgerforhold</h2><p>Satser settes per produkt.</p>',
    'e2e-draft-no-1',
    'tenant_commercial',
    v_ver_num
  );
  v_r := public.publish_sales_partner_seller_commission_terms(
    'e2e-publish-no-1',
    true,
    'tenant_commercial',
    'no'
  );
  select v.id into v_ver_no
  from public.sales_partner_seller_commission_terms_versions v
  join public.sales_partner_seller_commission_terms_documents d on d.id = v.document_id
  where d.organization_id = v_org_a
    and v.locale = 'no'
    and v.version_number = v_ver_num
    and v.status = 'published'
  limit 1;
  v_ok := v_ver_no is not null and v_ver_no is distinct from v_ver_id;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'translation_same_version_number',
    'ok', v_ok,
    'en_version_id', v_ver_id,
    'no_version_id', v_ver_no,
    'version_number', v_ver_num
  ));

  -- 4) Company B cannot read company A drafts/workspace content
  perform set_config('request.jwt.claim.sub', v_owner_b::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_owner_b::text, 'role', 'authenticated')::text,
    true
  );
  v_r := public.get_sales_partner_seller_commission_terms('tenant_commercial', 'en');
  v_ok := coalesce(v_r->>'organization_id', '') is distinct from v_org_a::text
    and not exists (
      select 1
      from public.sales_partner_seller_commission_terms_documents d
      where d.organization_id = v_org_a
        and d.id::text = coalesce(v_r->>'document_id', '')
    );
  -- Also assert B cannot SELECT A rows via table (revoked) — use RPC isolation
  v_ok := v_ok and (
    v_r->>'organization_id' = v_org_b::text
    or v_r->>'publication_status' in ('missing', 'draft')
    or v_r->'published' is null
    or (v_r->'published'->>'organization_id') is null
  );
  -- Stronger: B workspace org must be B when ok
  if (v_r->>'ok')::boolean is true then
    v_ok := (v_r->>'organization_id') = v_org_b::text;
  end if;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'b_cannot_read_a_workspace',
    'ok', v_ok,
    'rpc', v_r
  ));

  -- 5) Anon apply rejects missing consent
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{}', true);
  v_r := public.submit_public_sales_partner_seller_application(
    v_slug,
    'applicant@example.com',
    'Applicant',
    'Applicant Co',
    '',
    'e2e-apply-no-consent',
    false,
    v_ver_id,
    v_ver_num,
    'en'
  );
  v_ok := (v_r->>'reason') = 'consent_required' and coalesce((v_r->>'persisted')::boolean, true) is false;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'anon_apply_consent_required',
    'ok', v_ok,
    'rpc', v_r
  ));

  -- 6) Anon apply rejects stale version
  v_r := public.submit_public_sales_partner_seller_application(
    v_slug,
    'applicant2@example.com',
    'Applicant Two',
    null,
    '',
    'e2e-apply-stale',
    true,
    gen_random_uuid(),
    999,
    'en'
  );
  v_ok := (v_r->>'reason') in ('stale_or_invalid_version', 'terms_missing');
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'anon_apply_stale_version',
    'ok', v_ok,
    'rpc', v_r
  ));

  -- 7) Anon apply success + acceptance history row
  v_r := public.submit_public_sales_partner_seller_application(
    v_slug,
    'seller-apply@example.com',
    'Seller Apply',
    'Seller Co',
    '',
    'e2e-apply-ok',
    true,
    v_ver_id,
    v_ver_num,
    'en'
  );
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and exists (
      select 1 from public.sales_partner_seller_applications a
      where a.owner_tenant_id = v_org_a
        and a.idempotency_key = 'e2e-apply-ok'
        and a.accepted_terms_version_id = v_ver_id
        and a.accepted_terms_version_number = v_ver_num
        and a.accepted_terms_locale = 'en'
    )
    and exists (
      select 1 from public.sales_partner_seller_commission_terms_acceptances acc
      where acc.organization_id = v_org_a
        and acc.version_id = v_ver_id
        and acc.accepted_locale = 'en'
    );
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'anon_apply_persists_acceptance',
    'ok', v_ok,
    'rpc', v_r
  ));

  -- 8) Seller membership: current + accepted + language switch does not require reaccept
  -- Seed seller acceptance for membership path
  insert into public.sales_partner_seller_commission_terms_acceptances (
    organization_id, program_id, application_id, seller_user_id, applicant_identity,
    version_id, version_number, content_hash, accepted_locale, acceptance_action
  )
  select
    v_org_a, v_prog_a, null, v_seller, 'terms-e2e-s-' || v_seller::text || '@example.com',
    v_ver_id, v_ver_num, v_hash, 'en', 'accept'
  where not exists (
    select 1 from public.sales_partner_seller_commission_terms_acceptances
    where organization_id = v_org_a and seller_user_id = v_seller and version_id = v_ver_id
  );

  perform set_config('request.jwt.claim.sub', v_seller::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_seller::text, 'role', 'authenticated')::text,
    true
  );
  v_r := public.get_seller_sales_partner_commission_terms(v_org_a, v_prog_a, 'en');
  v_ok := coalesce((v_r->>'ok')::boolean, false)
    and v_r->'current' is not null
    and v_r->'accepted' is not null
    and jsonb_typeof(v_r->'history') = 'array';
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'seller_read_current_accepted_history',
    'ok', v_ok,
    'rpc', v_r
  ));

  v_r := public.get_seller_sales_partner_commission_terms(v_org_a, v_prog_a, 'no');
  v_reaccept := coalesce((v_r->>'reacceptance_required')::boolean, true);
  v_ok := v_reaccept is false;
  v_results := v_results || jsonb_build_array(jsonb_build_object(
    't', 'language_switch_no_reaccept',
    'ok', v_ok,
    'reacceptance_required', v_reaccept,
    'rpc', v_r
  ));

  -- Cleanup fixtures (retain nothing from ephemeral E2E)
  delete from public.sales_partner_seller_commission_terms_acceptances
  where organization_id in (v_org_a, v_org_b);
  delete from public.sales_partner_seller_applications
  where owner_tenant_id in (v_org_a, v_org_b);
  delete from public.sales_partner_seller_commission_terms_versions v
  using public.sales_partner_seller_commission_terms_documents d
  where v.document_id = d.id and d.organization_id in (v_org_a, v_org_b);
  delete from public.sales_partner_seller_commission_terms_documents
  where organization_id in (v_org_a, v_org_b);
  delete from public.sales_partner_recruitment_landings where id = v_landing;
  delete from public.sales_partner_program_memberships where program_id in (v_prog_a, v_prog_b);
  delete from public.sales_partner_programs where id in (v_prog_a, v_prog_b);
  delete from public.sales_partner_program_licenses where id in (v_lic_a, v_lic_b);
  delete from public.organization_users where organization_id in (v_org_a, v_org_b);
  delete from public.users where id in (v_user_a, v_user_b, v_user_s);
  delete from public.companies where id in (v_org_a, v_org_b);
  delete from public.organizations where id in (v_org_a, v_org_b);
  delete from public.customers where id in (v_org_a, v_org_b);
  delete from auth.users where id in (v_owner_a, v_owner_b, v_seller);

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{}', true);

  return jsonb_build_object(
    'ok', (
      select bool_and(coalesce((x->>'ok')::boolean, false))
      from jsonb_array_elements(v_results) x
    ),
    'environment', 'staging_live_e2e',
    'project', 'auedugihkduoaikfusqe',
    'cases', v_results
  );
exception when others then
  -- Best-effort cleanup on failure
  begin
    delete from public.sales_partner_seller_commission_terms_acceptances
    where organization_id in (v_org_a, v_org_b);
    delete from public.sales_partner_seller_applications
    where owner_tenant_id in (v_org_a, v_org_b);
    delete from public.sales_partner_seller_commission_terms_versions v
    using public.sales_partner_seller_commission_terms_documents d
    where v.document_id = d.id and d.organization_id in (v_org_a, v_org_b);
    delete from public.sales_partner_seller_commission_terms_documents
    where organization_id in (v_org_a, v_org_b);
    delete from public.sales_partner_recruitment_landings where slug = v_slug;
    delete from public.sales_partner_program_memberships where program_id in (v_prog_a, v_prog_b);
    delete from public.sales_partner_programs where id in (v_prog_a, v_prog_b);
    delete from public.sales_partner_program_licenses where id in (v_lic_a, v_lic_b);
    delete from public.organization_users where organization_id in (v_org_a, v_org_b);
    delete from public.users where id in (v_user_a, v_user_b, v_user_s);
    delete from public.companies where id in (v_org_a, v_org_b);
    delete from public.organizations where id in (v_org_a, v_org_b);
    delete from public.customers where id in (v_org_a, v_org_b);
    delete from auth.users where id in (v_owner_a, v_owner_b, v_seller);
  exception when others then
    null;
  end;
  return jsonb_build_object(
    'ok', false,
    'error', SQLERRM,
    'sqlstate', SQLSTATE,
    'cases', v_results
  );
end;
$function$;

revoke all on function public._sp_seller_commission_terms_staging_live_e2e_v1() from public, anon, authenticated;
grant execute on function public._sp_seller_commission_terms_staging_live_e2e_v1() to service_role;
