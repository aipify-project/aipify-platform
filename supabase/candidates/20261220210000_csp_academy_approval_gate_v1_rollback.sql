-- ROLLBACK CANDIDATE for 20261220210000_csp_academy_approval_gate_v1.sql
-- Restores the live combined training helper captured 20.12.2026.
-- Does not delete certifications, progress, or seller records.

create or replace function public._csp_academy_status_training(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in (
    'approved', 'active', 'certified', 'in_academy',
    'applied', 'pending', 'certification_required'
  );
$$;

revoke all on function public._csp_academy_status_training(text) from public, anon, authenticated;
