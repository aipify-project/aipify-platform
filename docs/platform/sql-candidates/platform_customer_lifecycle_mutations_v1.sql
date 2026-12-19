-- Candidate: Platform customer lifecycle mutations.
-- Super Admin only. Confirmation + reason required. No Stripe cancel/refund.
-- Permanent delete is out of scope here.
-- Expands customers.status so suspend/archive can persist.
-- Paused remains the billing pause status and is not treated as admin suspend.
-- Not applied. Requires owner YES.

do $status_check$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.customers'::regclass
      and conname = 'customers_status_check'
  ) then
    alter table public.customers drop constraint customers_status_check;
    alter table public.customers
      add constraint customers_status_check
      check (status = any (array['trial'::text, 'active'::text, 'paused'::text, 'cancelled'::text, 'overdue'::text, 'suspended'::text, 'archived'::text]));
  end if;
end;
$status_check$;

create or replace function public._ppsf_require_super_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.platform_admins pa
    where pa.auth_user_id = auth.uid()
      and pa.role = 'super_admin'
      and coalesce(pa.status, 'active') = 'active'
  ) then
    raise exception 'Platform portal access denied';
  end if;
end;
$$;

revoke all on function public._ppsf_require_super_admin() from public, anon;
grant execute on function public._ppsf_require_super_admin() to authenticated;

create or replace function public.apply_platform_portal_customer_lifecycle(
  p_customer_id uuid,
  p_action text,
  p_reason text,
  p_confirmation boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_reason text := btrim(coalesce(p_reason, ''));
  v_customer public.customers;
  v_company public.companies;
  v_next text;
  v_prev text;
begin
  perform public._ppsf_require_super_admin();

  if p_confirmation is not true then
    raise exception 'confirmation required';
  end if;
  if char_length(v_reason) < 8 or char_length(v_reason) > 500 then
    raise exception 'reason required';
  end if;
  if v_action not in ('suspend', 'reactivate', 'close', 'archive', 'restore') then
    raise exception 'invalid action';
  end if;

  select * into v_customer from public.customers where id = p_customer_id;
  if v_customer.id is null then
    raise exception 'Customer not found';
  end if;

  select * into v_company from public.companies where id = v_customer.company_id;
  if coalesce(v_company.is_platform, false) then
    raise exception 'protected platform company';
  end if;

  v_prev := lower(coalesce(v_customer.status, 'active'));

  if v_action = 'suspend' then
    if v_prev in ('cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed') then
      raise exception 'invalid transition';
    end if;
    v_next := 'suspended';
  elsif v_action = 'reactivate' then
    if v_prev <> 'suspended' then
      raise exception 'invalid transition';
    end if;
    v_next := 'active';
  elsif v_action = 'close' then
    if v_prev in ('archived', 'purged', 'deleted', 'removed') then
      raise exception 'invalid transition';
    end if;
    v_next := 'cancelled';
  elsif v_action = 'archive' then
    v_next := 'archived';
  else
    if v_prev not in ('archived', 'cancelled', 'canceled') then
      raise exception 'invalid transition';
    end if;
    v_next := 'active';
  end if;

  update public.customers
  set status = v_next,
      updated_at = now()
  where id = p_customer_id;

  begin
    perform public.record_trust_audit_event(
      p_customer_id,
      'platform_customer_lifecycle_' || v_action,
      'success',
      null,
      v_reason,
      'platform_admin',
      null,
      jsonb_build_object('previous_status', v_prev, 'next_status', v_next)
    );
  exception
    when undefined_function then
      null;
    when others then
      null;
  end;

  return jsonb_build_object(
    'ok', true,
    'customer_id', p_customer_id,
    'previous_status', v_prev,
    'status', v_next
  );
end;
$$;

revoke all on function public.apply_platform_portal_customer_lifecycle(uuid, text, text, boolean)
  from public, anon;
grant execute on function public.apply_platform_portal_customer_lifecycle(uuid, text, text, boolean)
  to authenticated;

-- APP deny for suspended / closed / archived customer relations.
create or replace function public._apsf260_require_app_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user public.users;
  v_res jsonb;
  v_company_id uuid;
  v_customer_id uuid;
  v_sub_status text;
  v_license_status text;
  v_organization_role text;
  v_customer_status text;
begin
  if auth.uid() is null then
    raise exception 'APP portal access denied';
  end if;

  select u.*
  into v_user
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user.id is null then
    raise exception 'APP portal access denied';
  end if;

  v_res := public._app_resolve_customer_tenant_for_auth();

  if v_res->>'resolution_state' <> 'ready_candidate' then
    raise exception 'APP portal access denied';
  end if;

  v_company_id := nullif(v_res->>'company_id', '')::uuid;
  v_customer_id := nullif(v_res->>'customer_id', '')::uuid;
  v_organization_role := nullif(v_res->>'organization_role', '');

  if v_customer_id is null or v_company_id is null then
    raise exception 'APP portal access denied';
  end if;

  select lower(coalesce(c.status, 'active'))
    into v_customer_status
  from public.customers c
  where c.id = v_customer_id;

  if v_customer_status in ('suspended', 'cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed') then
    raise exception 'APP portal access denied';
  end if;

  v_sub_status := public._apsf260_subscription_status(v_company_id);

  if v_sub_status is not null and v_sub_status not in ('active', 'trialing', 'past_due') then
    raise exception 'Active subscription required';
  end if;

  v_license_status := public.resolve_license_service_status(v_customer_id);

  if v_license_status is not null and v_license_status not in ('active', 'grace_period') then
    raise exception 'Active subscription required';
  end if;

  return jsonb_build_object(
    'organization_role', coalesce(
      v_organization_role,
      public._apsf260_map_org_role(v_user.role)
    ),
    'company_id', v_company_id,
    'license_status', coalesce(v_license_status, v_sub_status, 'active')
  );
end;
$$;
