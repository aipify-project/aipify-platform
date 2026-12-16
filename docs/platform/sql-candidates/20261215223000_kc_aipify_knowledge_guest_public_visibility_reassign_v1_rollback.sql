-- Rollback: YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1
-- Restores visibility / updated_at from backup. Does NOT delete backup evidence.

begin;

do $guard$
begin
  if not exists (select 1 from public._aipify_kc_guest_public_visibility_v1_backup) then
    raise exception 'YES_KC_AIPIFY_KNOWLEDGE_GUEST_PUBLIC_VISIBILITY_REASSIGN_V1 rollback: backup empty; refusing';
  end if;
end
$guard$;

update public.aipify_knowledge_articles a
set
  visibility = b.visibility,
  updated_at = coalesce(b.prior_updated_at, a.updated_at)
from public._aipify_kc_guest_public_visibility_v1_backup b
where a.id = b.id;

commit;
