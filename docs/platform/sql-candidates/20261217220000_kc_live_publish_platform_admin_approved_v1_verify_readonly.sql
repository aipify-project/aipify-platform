-- Verify RO: YES_KC_LIVE_PUBLISH_PLATFORM_ADMIN_APPROVED_V1
-- Expect: platform_admin published with kompis_retrieval > 0 after apply.
-- Expect: draft platform_admin rows remain unpublished.
-- Expect: public_aipify filter count unchanged by this pack alone.

select
  (select count(*)::int
   from public.knowledge_evolution_articles
   where workflow_status = 'published'
     and 'platform_admin' = any(coalesce(audiences, '{}'::text[]))
     and 'kompis_retrieval' = any(coalesce(visibility_purposes, '{}'::text[]))
  ) as platform_admin_published_kompis,
  (select count(*)::int
   from public._aipify_kc_live_publish_platform_admin_approved_v1_backup
  ) as backup_rows,
  (select jsonb_array_length(coalesce(r->'items','[]'::jsonb))
   from public._platform_kompis_filter_knowledge_internal(
     p_request_audiences := array['platform_admin']::text[],
     p_workspace := 'platform',
     p_program_scope := null,
     p_allowed_product_refs := array[]::text[],
     p_allowed_panel_refs := array[]::text[],
     p_allow_internal_only := true
   ) as r
  ) as platform_admin_filter_item_count,
  (select count(*)::int
   from public.knowledge_evolution_articles
   where workflow_status = 'draft'
     and 'platform_admin' = any(coalesce(audiences, '{}'::text[]))
  ) as platform_admin_drafts_remain;
