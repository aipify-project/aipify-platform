-- Rollback candidate for platform_customer_lifecycle_mutations_v1.
-- Restores APP access gate without customer-status deny.
-- Drops lifecycle writer. Restores the previous customers.status check.
-- Does not rewrite customer rows. If suspended/archived rows exist, restore the
-- previous status from audit details before re-adding the old check.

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
      check (status = any (array['trial'::text, 'active'::text, 'paused'::text, 'cancelled'::text, 'overdue'::text]));
  end if;
end;
$status_check$;

drop function if exists public.apply_platform_portal_customer_lifecycle(uuid, text, text, boolean);
drop function if exists public._ppsf_require_super_admin();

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
