-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Tightens canonical seller Academy training identity so new applicants
-- train only after program approval. Does not rewrite exams, questions,
-- certificates, dual-gate, or registration writers.
-- Does not reapply combined/V2/V3 Academy packs.

do $preflight$
begin
  if to_regprocedure('public._csp_academy_status_training(text)') is null then
    raise exception 'csp_academy_approval_gate_missing_parent' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public._csp_academy_status_training(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in (
    'approved', 'active', 'certified', 'in_academy'
  );
$$;

revoke all on function public._csp_academy_status_training(text) from public, anon, authenticated;

do $verify$
begin
  if position('applied' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) > 0
     or position('certification_required' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) > 0
     or position('approved' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) = 0
     or position('in_academy' in pg_get_functiondef('public._csp_academy_status_training(text)'::regprocedure)) = 0 then
    raise exception 'csp_academy_approval_gate_incomplete' using errcode = 'P0001';
  end if;
end
$verify$;
