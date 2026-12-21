-- Production rollback candidate — restores paid APP license gate on support access.
-- SQL CANDIDATE ROLLBACK — NOT APPLIED
-- Restores the live protected support access helper.

create or replace function public._apsr271_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_access jsonb;
  v_user public.users;
begin
  v_access := public._apsf260_require_app_access();
  select u.* into v_user from public.users u where u.auth_user_id = auth.uid() limit 1;
  return v_access || jsonb_build_object(
    'user_id', v_user.id,
    'can_manage', (v_access->>'organization_role') in ('organization_owner', 'organization_admin', 'organization_manager')
  );
end;
$$;

revoke all on function public._apsr271_access_context() from public, anon;
grant execute on function public._apsr271_access_context() to authenticated;

drop function if exists public._apsr271_company_for_seller_profile();
