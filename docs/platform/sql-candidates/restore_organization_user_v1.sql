-- PREPARED_ONLY — do not apply until exact owner Staging/Production YES.
-- AIPIFY — restore_organization_user V1 (reopen after suspend)
--
-- PURPOSE
--   Pair with suspend_organization_user so Team Center can reopen access without
--   inventing a parallel membership model.
--
-- EFFECTS (when applied)
--   + public.restore_organization_user(uuid)
--   GRANT EXECUTE to authenticated
--
-- NON-EFFECTS
--   Does NOT change invite email delivery
--   Does NOT alter get_customer_team_center (see member_status candidate)
--   Does NOT write test users
--
-- DEPENDS ON
--   public.organization_users(organization_id, user_id, status)
--   public._irp_require_permission('users.update')
--   public._mta_require_organization()
--   public._irp_log_identity_event(...)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   DROP FUNCTION public.restore_organization_user(uuid);

create or replace function public.restore_organization_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  perform public._irp_require_permission('users.update');
  v_org_id := public._mta_require_organization();

  update public.organization_users
  set status = 'active', updated_at = now()
  where organization_id = v_org_id
    and user_id = p_user_id
    and status = 'suspended';

  if not found then
    return jsonb_build_object(
      'status', 'not_restored',
      'user_id', p_user_id,
      'reason', 'not_suspended_or_missing'
    );
  end if;

  perform public._irp_log_identity_event(
    v_org_id,
    'user_restored',
    jsonb_build_object('user_id', p_user_id)
  );

  return jsonb_build_object('status', 'active', 'user_id', p_user_id);
end;
$$;

grant execute on function public.restore_organization_user(uuid) to authenticated;
