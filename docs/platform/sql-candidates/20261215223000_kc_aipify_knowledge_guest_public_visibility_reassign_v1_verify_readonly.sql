-- VERIFY READ-ONLY — YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1
-- Expected after APPLY: still_public = 0; now_authenticated = 5; rows still exist = 5

select
  count(*) filter (where visibility = 'public')::int as still_public,
  count(*) filter (where visibility = 'authenticated')::int as now_authenticated,
  count(*)::int as rows_present
from public.aipify_knowledge_articles
where id in (
  'd3f6cead-6a9f-433c-9a21-d152799aa394'::uuid,
  '88ac5d4b-f1bb-410b-a4b9-5199fd6740d4'::uuid,
  'fd35b131-d1c0-478a-821e-583fb29b8d59'::uuid,
  '75a16b3f-2d50-4890-9ea8-ab0338444c1b'::uuid,
  '4cdad247-0f90-47e2-8ac2-636b8de3086e'::uuid
);

-- Unonight tenant FAQ baseline must remain 3
select count(*)::int as unonight_faq_items
from public.knowledge_faq_items
where organization_id = '32d748eb-9a66-4174-a416-18a813610d3e';
