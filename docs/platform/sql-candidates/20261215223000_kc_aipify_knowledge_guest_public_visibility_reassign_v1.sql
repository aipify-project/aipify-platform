-- AIPIFY KC P0 — Reassign misplaced guest FAQ visibility on aipify_knowledge_articles
-- Token: YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1
-- Exact IDs + updated_at versions (Production RO 2026-12-16).
-- public → authenticated; preserve body/slug/status; no UnoNight mutations.
-- Does NOT touch Website Kompis frozen chain.

begin;

create table if not exists public._aipify_kc_guest_public_visibility_v1_backup (
  id uuid primary key,
  slug text not null,
  visibility text not null,
  prior_updated_at timestamptz not null,
  backed_up_at timestamptz not null default now()
);

alter table public._aipify_kc_guest_public_visibility_v1_backup enable row level security;
revoke all on table public._aipify_kc_guest_public_visibility_v1_backup from public, anon, authenticated;

do $guard$
begin
  if exists (select 1 from public._aipify_kc_guest_public_visibility_v1_backup) then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1: backup already populated; refusing overwrite of rollback evidence';
  end if;
end
$guard$;

create temporary table _aipify_kc_guest_visibility_v1_reviewed (
  id uuid primary key,
  expected_updated_at timestamptz not null,
  expected_visibility text not null
) on commit drop;

insert into _aipify_kc_guest_visibility_v1_reviewed (id, expected_updated_at, expected_visibility)
values
  ('d3f6cead-6a9f-433c-9a21-d152799aa394'::uuid, '2026-06-21T15:08:28.796758+00:00'::timestamptz, 'public'),
  ('88ac5d4b-f1bb-410b-a4b9-5199fd6740d4'::uuid, '2026-06-21T15:08:28.796758+00:00'::timestamptz, 'public'),
  ('fd35b131-d1c0-478a-821e-583fb29b8d59'::uuid, '2026-06-21T15:08:28.796758+00:00'::timestamptz, 'public'),
  ('75a16b3f-2d50-4890-9ea8-ab0338444c1b'::uuid, '2026-06-21T15:08:28.796758+00:00'::timestamptz, 'public'),
  ('4cdad247-0f90-47e2-8ac2-636b8de3086e'::uuid, '2026-06-21T15:08:28.796758+00:00'::timestamptz, 'public');

do $assert$
declare
  v_reviewed int;
  v_match int;
begin
  select count(*) into v_reviewed from _aipify_kc_guest_visibility_v1_reviewed;
  if v_reviewed <> 5 then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1: expected 5 reviewed rows, found %', v_reviewed;
  end if;

  select count(*) into v_match
  from _aipify_kc_guest_visibility_v1_reviewed r
  join public.aipify_knowledge_articles a on a.id = r.id
  where a.updated_at = r.expected_updated_at
    and a.visibility = r.expected_visibility
    and a.tenant_id is null;

  if v_match <> 5 then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1: id/version/visibility match=% (expected 5); refusing mutation', v_match;
  end if;
end
$assert$;

insert into public._aipify_kc_guest_public_visibility_v1_backup (
  id, slug, visibility, prior_updated_at
)
select a.id, a.slug, a.visibility, a.updated_at
from public.aipify_knowledge_articles a
join _aipify_kc_guest_visibility_v1_reviewed r on r.id = a.id
where a.updated_at = r.expected_updated_at
  and a.visibility = r.expected_visibility
  and a.tenant_id is null;

do $backup$
declare
  v_backup int;
begin
  select count(*) into v_backup from public._aipify_kc_guest_public_visibility_v1_backup;
  if v_backup <> 5 then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1: backup_rows=% (expected 5)', v_backup;
  end if;
end
$backup$;

update public.aipify_knowledge_articles a
set
  visibility = 'authenticated',
  updated_at = now()
from public._aipify_kc_guest_public_visibility_v1_backup b
where a.id = b.id
  and a.updated_at = b.prior_updated_at
  and a.visibility = 'public';

do $post$
declare
  v_auth int;
begin
  select count(*) into v_auth
  from public.aipify_knowledge_articles a
  join public._aipify_kc_guest_public_visibility_v1_backup b on b.id = a.id
  where a.visibility = 'authenticated';

  if v_auth <> 5 then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1: post-update authenticated=% (expected 5)', v_auth;
  end if;
end
$post$;

commit;
