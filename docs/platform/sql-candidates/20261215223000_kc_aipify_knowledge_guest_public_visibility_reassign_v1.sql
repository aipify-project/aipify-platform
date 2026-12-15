-- AIPIFY KC P0 — Reassign misplaced guest FAQ visibility on aipify_knowledge_articles
-- Token: YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1
-- Exact IDs (Production RO 2026-12-15) — preserve rows/body/translations; visibility only.
-- public → authenticated (global guest ops FAQs are not Aipify public marketing corpus).

begin;

create table if not exists public._aipify_kc_guest_public_visibility_v1_backup (
  id uuid primary key,
  slug text not null,
  visibility text not null,
  prior_updated_at timestamptz,
  backed_up_at timestamptz not null default now()
);

delete from public._aipify_kc_guest_public_visibility_v1_backup;

insert into public._aipify_kc_guest_public_visibility_v1_backup (
  id, slug, visibility, prior_updated_at
)
select id, slug, visibility, updated_at
from public.aipify_knowledge_articles
where id in (
  'd3f6cead-6a9f-433c-9a21-d152799aa394'::uuid,
  '88ac5d4b-f1bb-410b-a4b9-5199fd6740d4'::uuid,
  'fd35b131-d1c0-478a-821e-583fb29b8d59'::uuid,
  '75a16b3f-2d50-4890-9ea8-ab0338444c1b'::uuid,
  '4cdad247-0f90-47e2-8ac2-636b8de3086e'::uuid
)
and visibility = 'public';

update public.aipify_knowledge_articles a
set
  visibility = 'authenticated',
  updated_at = now()
from public._aipify_kc_guest_public_visibility_v1_backup b
where a.id = b.id;

commit;
