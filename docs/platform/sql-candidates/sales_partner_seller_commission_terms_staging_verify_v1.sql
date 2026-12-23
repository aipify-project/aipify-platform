-- =============================================================================
-- STAGING VERIFY — Company Seller Commission Terms V1 (Agent 1 + Agent 2)
-- =============================================================================
-- Staging only. Do not run on Production.
-- Agent 2: execute under actual authenticated Staging users for tenant isolation
-- (company A owner, company B owner, seller membership, anon apply).
-- This harness asserts object presence + privilege posture; live auth cases
-- must be run by Agent 2 with Staging identities.
-- =============================================================================

create or replace function public._sp_seller_commission_terms_staging_verify_v1()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_checks jsonb := '[]'::jsonb;
  v_ok boolean := true;
  v_item jsonb;
begin
  -- Object presence
  foreach v_item in array array[
    jsonb_build_object(
      'check', 'tables_present',
      'pass', (
        to_regclass('public.sales_partner_seller_commission_terms_documents') is not null
        and to_regclass('public.sales_partner_seller_commission_terms_versions') is not null
        and to_regclass('public.sales_partner_seller_commission_terms_acceptances') is not null
      )
    ),
    jsonb_build_object(
      'check', 'sanitize_helper_present',
      'pass', to_regprocedure('public._sp_seller_commission_terms_sanitize_html(text)') is not null
    ),
    jsonb_build_object(
      'check', 'save_draft_takes_raw_html_not_client_hash',
      'pass', to_regprocedure(
        'public.save_sales_partner_seller_commission_terms_draft(text,text,text,text,text,integer)'
      ) is not null
        and to_regprocedure(
          'public.save_sales_partner_seller_commission_terms_draft(text,text,text,text,text,text)'
        ) is null
    ),
    jsonb_build_object(
      'check', 'seller_access_rpcs_present',
      'pass', (
        to_regprocedure('public.get_seller_sales_partner_commission_terms(uuid,uuid,text)') is not null
        and to_regprocedure(
          'public.reaccept_seller_sales_partner_commission_terms(uuid,uuid,boolean,uuid,integer,text,text)'
        ) is not null
      )
    ),
    jsonb_build_object(
      'check', 'apply_gate_signature_present',
      'pass', to_regprocedure(
        'public.submit_public_sales_partner_seller_application(text,text,text,text,text,text,boolean,uuid,integer,text)'
      ) is not null
    ),
    jsonb_build_object(
      'check', 'tables_revoked_from_authenticated',
      'pass', not exists (
        select 1
        from information_schema.role_table_grants g
        where g.table_schema = 'public'
          and g.table_name in (
            'sales_partner_seller_commission_terms_documents',
            'sales_partner_seller_commission_terms_versions',
            'sales_partner_seller_commission_terms_acceptances'
          )
          and g.grantee in ('anon', 'authenticated', 'PUBLIC')
          and g.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
      )
    ),
    jsonb_build_object(
      'check', 'glc_locale_helper_references_platform_language_definitions',
      'pass', (
        pg_get_functiondef('public._sp_seller_commission_terms_assert_locale(text)'::regprocedure)
        like '%platform_language_definitions%'
      )
    ),
    jsonb_build_object(
      'check', 'ui_aliases_present',
      'pass', (
        to_regprocedure('public.get_sales_partner_seller_commission_terms_bundle(text)') is not null
        and to_regprocedure(
          'public.upsert_sales_partner_seller_commission_terms_draft(text,text,text,text)'
        ) is not null
      )
    ),
    jsonb_build_object(
      'check', 'decide_binds_membership_present',
      'pass', (
        to_regprocedure('public.decide_sales_partner_seller_application(uuid,text,boolean,text)') is not null
        and pg_get_functiondef(
          'public.decide_sales_partner_seller_application(uuid,text,boolean,text)'::regprocedure
        ) like '%activate_sales_partner_seller_seat%'
        and pg_get_functiondef(
          'public.decide_sales_partner_seller_application(uuid,text,boolean,text)'::regprocedure
        ) like '%sales_partner_seller_commission_terms_acceptances%'
      )
    )
  ]
  loop
    v_checks := v_checks || jsonb_build_array(v_item);
    if (v_item->>'pass')::boolean is not true then
      v_ok := false;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', v_ok,
    'environment', 'staging_verify_harness',
    'agent2_required', jsonb_build_array(
      'authenticated_company_a_owner_save_draft_publish',
      'authenticated_company_b_cannot_read_company_a_drafts',
      'direct_rpc_save_with_script_html_persists_sanitized_only',
      'seller_membership_can_read_current_and_accepted',
      'anon_apply_rejects_missing_consent_and_stale_version',
      'concurrent_publish_rejects_stale_application_acceptance',
      'approve_application_creates_membership_and_binds_acceptance',
      'locale_switch_same_version_number_does_not_require_reaccept',
      'kompis_reads_published_company_terms_only_never_invents'
    ),
    'checks', v_checks
  );
end;
$function$;

revoke all on function public._sp_seller_commission_terms_staging_verify_v1() from public, anon, authenticated;
grant execute on function public._sp_seller_commission_terms_staging_verify_v1() to service_role;
