-- PREPARED_ONLY — do not apply until exact owner Production/Staging YES.
-- AIPIFY — suspend_organization_user last-owner containment V1
--
-- PURPOSE
--   Production suspend currently updates without protecting the last active owner.
--   This candidate REPLACE-only adds last-owner containment. It is NOT a replay of
--   staging_bedrift_identity_team_prerequisite_v13.sql (no Identity/Team scaffold).
--
-- EFFECTS (when applied)
--   REPLACE public.suspend_organization_user(uuid) body with last-owner guard
--   GRANT EXECUTE to authenticated
--   REVOKE EXECUTE from anon
--
-- NON-EFFECTS
--   Does NOT create team_invitations / IRP helpers / other prerequisite objects
--   Does NOT enable invite email
--   Does NOT alter restore or get_customer_team_center
--
-- DEPENDS ON
--   public.organization_users(organization_id, user_id, role, status)
--   public._irp_require_permission(text, uuid DEFAULT NULL)
--   public._mta_require_organization(uuid DEFAULT NULL)
--   public._irp_log_identity_event(uuid, text, jsonb)
--   Existing public.suspend_organization_user(uuid) (Production has it)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   Restore prior suspend_organization_user body from Production catalog backup.

create or replace function public.suspend_organization_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_role text;
  v_owner_count integer;
begin
  perform public._irp_require_permission('users.update');
  v_org_id := public._mta_require_organization();

  select ou.role into v_role
  from public.organization_users ou
  where ou.organization_id = v_org_id and ou.user_id = p_user_id;

  if v_role = 'owner' then
    select count(*)::int into v_owner_count
    from public.organization_users ou
    where ou.organization_id = v_org_id
      and ou.status = 'active'
      and ou.role = 'owner';
    if coalesce(v_owner_count, 0) <= 1 then
      raise exception 'Cannot suspend the last active owner';
    end if;
  end if;

  update public.organization_users
  set status = 'suspended', updated_at = now()
  where organization_id = v_org_id and user_id = p_user_id;

  perform public._irp_log_identity_event(
    v_org_id,
    'user_suspended',
    jsonb_build_object('user_id', p_user_id)
  );

  return jsonb_build_object('status', 'suspended', 'user_id', p_user_id);
end;
$$;

grant execute on function public.suspend_organization_user(uuid) to authenticated;
revoke all on function public.suspend_organization_user(uuid) from anon;
revoke all on function public.suspend_organization_user(uuid) from public;
