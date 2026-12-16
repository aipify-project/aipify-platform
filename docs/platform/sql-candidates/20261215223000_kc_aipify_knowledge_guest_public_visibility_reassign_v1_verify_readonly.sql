-- VERIFY READ-ONLY — YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1
-- Expected after APPLY: still_public=0 · now_authenticated=5 · rows_present=5 · backup_rows=5
-- Tenant FAQ corpora (including UnoNight knowledge_faq_items) are out of scope — not mutated.

select
  count(*) filter (where visibility = 'public')::int as still_public,
  count(*) filter (where visibility = 'authenticated')::int as now_authenticated,
  count(*)::int as rows_present,
  (select count(*)::int from public._aipify_kc_guest_public_visibility_v1_backup) as backup_rows
from public.aipify_knowledge_articles
where id in (
  'd3f6cead-6a9f-433c-9a21-d152799aa394'::uuid,
  '88ac5d4b-f1bb-410b-a4b9-5199fd6740d4'::uuid,
  'fd35b131-d1c0-478a-821e-583fb29b8d59'::uuid,
  '75a16b3f-2d50-4890-9ea8-ab0338444c1b'::uuid,
  '4cdad247-0f90-47e2-8ac2-636b8de3086e'::uuid
);
