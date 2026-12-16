-- VERIFY read-only: intelligent studio tool allowlisted; unknown tool rejected.
-- Apply-side effects = 0.

do $$
begin
  if not public._kompis_operator_tool_allowed('website_intelligent_studio_build') then
    raise exception 'VERIFY_FAIL: website_intelligent_studio_build not allowed';
  end if;
  if not public._kompis_operator_tool_allowed('website_page_draft_create') then
    raise exception 'VERIFY_FAIL: website_page_draft_create missing from allowlist';
  end if;
  if public._kompis_operator_tool_allowed('unknown_website_tool') then
    raise exception 'VERIFY_FAIL: unknown tool incorrectly allowed';
  end if;
  if public._kompis_operator_tool_requires_core_approval('website_intelligent_studio_build') then
    raise exception 'VERIFY_FAIL: intelligent studio must not require CORE.APPROVAL (draft-only)';
  end if;
  raise notice 'VERIFY_PASS: intelligent studio tool allowlist';
end $$;
