-- AIPIFY.KOMPIS.OPERATOR.INTELLIGENT.STUDIO.TOOL.ALLOWLIST.V1
-- Additive allowlist parity for website_intelligent_studio_build (draft-only; never publishes).
-- Apply-side effects = 0. No customer-name hardcoding. Replaces explicit IN-list only (no wildcards).

create or replace function public._kompis_operator_tool_allowed(p_tool_key text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_tool_key in (
    'customer_profile_read',
    'agreement_status_read',
    'license_status_read',
    'domain_installation_status_read',
    'website_kompis_status_read',
    'app_access_status_read',
    'support_cases_read',
    'support_case_read',
    'notifications_read',
    'organization_members_read',
    'activity_summary_read',
    'knowledge_search',
    'content_inventory_read',
    'operator_history_read',
    'website_overview_read',
    'website_pages_read',
    'website_page_read',
    'website_navigation_read',
    'website_seo_audit',
    'website_content_quality_audit',
    'website_locale_coverage_read',
    'website_publish_history_read',
    'website_health_read',
    'website_preview_status_read',
    'website_page_draft_create',
    'website_intelligent_studio_build',
    'website_page_draft_update',
    'website_seo_draft_update',
    'website_navigation_draft_update',
    'website_translation_draft_create',
    'website_section_draft_update',
    'website_image_metadata_draft_update',
    'website_draft_preview_create',
    'website_publish_approved_draft',
    'website_publish_rollback',
    'support_case_create',
    'support_case_reply',
    'notification_mark_read',
    'organization_profile_draft',
    'content_draft_create',
    'content_draft_update',
    'knowledge_draft_create'
  );
$$;

revoke all on function public._kompis_operator_tool_allowed(text) from public, anon;
grant execute on function public._kompis_operator_tool_allowed(text) to authenticated, service_role;
