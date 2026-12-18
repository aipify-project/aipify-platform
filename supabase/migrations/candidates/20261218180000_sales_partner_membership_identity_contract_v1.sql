-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Sales Partner membership identity contract.
-- Canonical seller_user_id is auth.users.id (auth.uid()).
-- Merchant organization remains sales_partner_programs.owner_tenant_id
--   (= organizations.id = customers.id). companies.id is a separate legacy key.
-- public.users.id may differ from public.users.auth_user_id and is not the membership key.
-- Does NOT rewrite organization/customer IDs into Auth IDs.
-- Remaps only public.users.id → auth_user_id when that mapping is unique and conflict-free.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Production apply requires a separate exact YES after Staging verification.

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_program_memberships') is null then
    raise exception 'dependency_missing_sales_partner_program_memberships' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.activate_sales_partner_seller_seat(uuid,uuid,text)') is null then
    raise exception 'dependency_missing_activate_sales_partner_seller_seat' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.list_seller_authorized_companies()') is null then
    raise exception 'dependency_missing_list_seller_authorized_companies' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.decide_sales_partner_seller_application(uuid,text,boolean,text)') is null then
    raise exception 'dependency_missing_decide_sales_partner_seller_application' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)') is null then
    raise exception 'dependency_missing_activate_sales_partner_commercial_license_from_payment' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public._sp_canonical_auth_user_id(p_candidate uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_auth uuid;
  v_count integer;
begin
  if p_candidate is null then
    return null;
  end if;

  if exists (select 1 from auth.users u where u.id = p_candidate) then
    return p_candidate;
  end if;

  -- Organization, customer, and company IDs are never seller/user identities.
  if to_regclass('public.organizations') is not null
     and exists (select 1 from public.organizations o where o.id = p_candidate) then
    return null;
  end if;
  if to_regclass('public.customers') is not null
     and exists (select 1 from public.customers c where c.id = p_candidate) then
    return null;
  end if;
  if to_regclass('public.companies') is not null
     and exists (select 1 from public.companies co where co.id = p_candidate) then
    return null;
  end if;

  if to_regclass('public.users') is null then
    return null;
  end if;

  select count(*)::integer into v_count
  from public.users pu
  where pu.id = p_candidate
    and pu.auth_user_id is not null
    and exists (select 1 from auth.users u where u.id = pu.auth_user_id);

  if v_count is distinct from 1 then
    return null;
  end if;

  select pu.auth_user_id into v_auth
  from public.users pu
  where pu.id = p_candidate
  limit 1;

  return v_auth;
end;
$$;

revoke all on function public._sp_canonical_auth_user_id(uuid) from public, anon, authenticated;

create or replace function public._sp_membership_identity_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth uuid;
begin
  if tg_op = 'UPDATE' and new.seller_user_id is not distinct from old.seller_user_id then
    return new;
  end if;

  v_auth := public._sp_canonical_auth_user_id(new.seller_user_id);
  if v_auth is null then
    raise exception 'seller_auth_user_required' using errcode = 'P0001';
  end if;

  new.seller_user_id := v_auth;
  return new;
end;
$$;

drop trigger if exists sales_partner_program_memberships_identity_guard
  on public.sales_partner_program_memberships;
create trigger sales_partner_program_memberships_identity_guard
before insert or update of seller_user_id
on public.sales_partner_program_memberships
for each row
execute procedure public._sp_membership_identity_guard();

-- Conflict-safe remap of legacy public.users.id only. Organization IDs stay unchanged.
update public.sales_partner_program_memberships m
set seller_user_id = public._sp_canonical_auth_user_id(m.seller_user_id),
    updated_at = now()
where public._sp_canonical_auth_user_id(m.seller_user_id) is not null
  and public._sp_canonical_auth_user_id(m.seller_user_id) is distinct from m.seller_user_id
  and not exists (
    select 1
    from public.sales_partner_program_memberships other
    where other.program_id = m.program_id
      and other.seller_user_id = public._sp_canonical_auth_user_id(m.seller_user_id)
      and other.id is distinct from m.id
  );

create or replace function public.activate_sales_partner_seller_seat(
  p_program_id uuid,
  p_seller_user_id uuid,
  p_role text default 'seller'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cap jsonb;
  v_membership public.sales_partner_program_memberships%rowtype;
  v_role text := coalesce(nullif(btrim(p_role), ''), 'seller');
  v_seller uuid;
  v_active integer;
  v_max integer;
begin
  if p_seller_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'seller_user_id_required');
  end if;

  v_seller := public._sp_canonical_auth_user_id(p_seller_user_id);
  if v_seller is null then
    return jsonb_build_object('ok', false, 'error', 'seller_auth_user_required');
  end if;

  if v_role not in ('program_owner', 'program_admin', 'seller', 'read_only') then
    return jsonb_build_object('ok', false, 'error', 'invalid_role');
  end if;

  perform 1
  from public.sales_partner_program_memberships
  where program_id = p_program_id
  for update;

  select * into v_membership
  from public.sales_partner_program_memberships
  where program_id = p_program_id
    and seller_user_id = v_seller
  for update;

  if found and v_membership.status = 'active' then
    return jsonb_build_object('ok', false, 'error', 'seller_already_active');
  end if;

  v_cap := public.assert_sales_partner_seller_capacity(p_program_id);
  if coalesce((v_cap ->> 'ok')::boolean, false) is not true then
    return v_cap;
  end if;

  if found then
    update public.sales_partner_program_memberships
    set status = 'active',
        role = v_role,
        updated_at = now()
    where id = v_membership.id
    returning * into v_membership;
  else
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      p_program_id, v_seller, v_role, 'active'
    )
    returning * into v_membership;
  end if;

  select count(*)::integer into v_active
  from public.sales_partner_program_memberships
  where program_id = p_program_id
    and status = 'active';

  v_max := (v_cap ->> 'max_active_sellers')::integer;

  return jsonb_build_object(
    'ok', true,
    'membership_id', v_membership.id,
    'program_id', p_program_id,
    'seller_user_id', v_seller,
    'active_seller_count', v_active,
    'max_active_sellers', v_max,
    'capacity_reached_after', v_active >= v_max,
    'notification_delivery_implemented', false,
    'settlement_activated', false
  );
end;
$$;

create or replace function public.list_seller_authorized_companies()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'companies', '[]'::jsonb);
  end if;

  if to_regclass('public.sales_partner_program_memberships') is null
     or to_regclass('public.sales_partner_programs') is null then
    return jsonb_build_object(
      'ok', true,
      'companies', '[]'::jsonb,
      'note', 'merchant_membership_tables_unavailable'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'companies', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'company_id', p.owner_tenant_id::text,
          'display_name', coalesce(
            nullif(btrim(coalesce(b.company_name, '')), ''),
            nullif(btrim(coalesce(o.name, '')), ''),
            p.owner_tenant_id::text
          ),
          'logo_url', nullif(btrim(coalesce(b.logo_path, '')), ''),
          'referral_token', nullif(btrim(coalesce(lnk.token, '')), ''),
          'referral_channel', case
            when nullif(btrim(coalesce(lnk.token, '')), '') is null then null
            else 'merchant_referral'
          end,
          'program_id', p.id::text,
          'membership_id', m.id::text,
          'membership_status', m.status
        )
        order by coalesce(
          nullif(btrim(coalesce(b.company_name, '')), ''),
          nullif(btrim(coalesce(o.name, '')), ''),
          p.owner_tenant_id::text
        )
      )
      from public.sales_partner_program_memberships m
      join public.sales_partner_programs p on p.id = m.program_id
      left join public.organizations o on o.id = p.owner_tenant_id
      left join lateral (
        select sb.company_name, sb.logo_path
        from public.sales_partner_program_branding sb
        where sb.owner_organization_id = p.owner_tenant_id
          and sb.program_key = 'tenant_commercial'
        limit 1
      ) b on true
      left join lateral (
        select t.token
        from public.sales_partner_merchant_sales_links t
        where t.program_id = p.id
          and t.owner_tenant_id = p.owner_tenant_id
          and t.seller_membership_id = m.id
          and t.status = 'active'
        order by t.updated_at desc nulls last
        limit 1
      ) lnk on true
      where public._sp_canonical_auth_user_id(m.seller_user_id) = v_uid
        and m.role = 'seller'
        and m.status = 'active'
        and p.kind = 'tenant_commercial'
        and coalesce(p.active, true) is true
    ), '[]'::jsonb)
  );
exception
  when undefined_table or undefined_column then
    return jsonb_build_object(
      'ok', true,
      'companies', '[]'::jsonb,
      'note', 'authorized_companies_projection_partial'
    );
end;
$function$;

revoke all on function public.list_seller_authorized_companies() from public;
revoke all on function public.list_seller_authorized_companies() from anon;
grant execute on function public.list_seller_authorized_companies() to authenticated;

create or replace function public.decide_sales_partner_seller_application(
  p_application_id uuid,
  p_decision text,
  p_confirmation boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_decision text;
  v_row public.sales_partner_seller_applications%rowtype;
  v_seller_uid uuid;
  v_membership_id uuid;
  v_capacity jsonb;
  v_membership_status text := null;
  v_acceptances_bound integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_decision := lower(trim(coalesce(p_decision, '')));
  if v_decision not in ('approved', 'declined') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_decision');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_seller_applications a
  where a.id = p_application_id
    and a.owner_tenant_id = v_org
    and a.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'application_not_found');
  end if;
  if v_row.status <> 'pending' then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'reason', 'already_decided',
      'status', v_row.status
    );
  end if;

  update public.sales_partner_seller_applications
  set status = v_decision,
      decided_at = now(),
      decided_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  if v_decision = 'approved' then
    v_seller_uid := public._sp_canonical_auth_user_id(v_row.applicant_auth_user_id);
    if v_seller_uid is null then
      select u.id into v_seller_uid
      from auth.users u
      where lower(u.email) = lower(v_row.applicant_email)
      limit 1;
      v_seller_uid := public._sp_canonical_auth_user_id(v_seller_uid);
    end if;

    if v_seller_uid is not null then
      begin
        v_capacity := public.activate_sales_partner_seller_seat(v_program, v_seller_uid, 'seller');
      exception
        when others then
          v_capacity := jsonb_build_object('ok', false, 'error', 'membership_activation_failed');
      end;

      -- Already-active seller is success for approval chain (idempotent).
      if coalesce((v_capacity->>'ok')::boolean, false) is not true
         and coalesce(v_capacity->>'error', '') is distinct from 'seller_already_active' then
        update public.sales_partner_seller_applications
        set status = 'pending',
            decided_at = null,
            decided_by_auth_user_id = null,
            updated_at = now()
        where id = v_row.id;
        return jsonb_build_object(
          'ok', false,
          'persisted', false,
          'reason', coalesce(v_capacity->>'error', 'seller_capacity_blocked'),
          'capacity', v_capacity
        );
      end if;

      v_membership_id := coalesce(
        nullif(v_capacity->>'membership_id', '')::uuid,
        (
          select m.id
          from public.sales_partner_program_memberships m
          where m.program_id = v_program
            and m.seller_user_id = v_seller_uid
          limit 1
        )
      );
      v_membership_status := 'active';

      -- Bind application acceptances to the seller user (preserves history rows).
      update public.sales_partner_seller_commission_terms_acceptances a
      set seller_user_id = v_seller_uid
      where a.application_id = v_row.id
        and a.organization_id = v_org
        and a.program_id = v_program
        and (a.seller_user_id is null or a.seller_user_id = v_seller_uid);

      get diagnostics v_acceptances_bound = row_count;

      -- If apply wrote columns on the application but acceptance row is missing, create it.
      if v_row.accepted_terms_version_id is not null
         and not exists (
           select 1
           from public.sales_partner_seller_commission_terms_acceptances a
           where a.application_id = v_row.id
         ) then
        insert into public.sales_partner_seller_commission_terms_acceptances (
          organization_id,
          program_id,
          application_id,
          seller_user_id,
          applicant_identity,
          version_id,
          version_number,
          content_hash,
          accepted_locale,
          acceptance_action,
          accepted_at
        )
        select
          v_org,
          v_program,
          v_row.id,
          v_seller_uid,
          lower(v_row.applicant_email),
          v.id,
          v.version_number,
          v.content_hash,
          coalesce(nullif(lower(trim(v_row.accepted_terms_locale)), ''), v.locale, 'en'),
          'accept',
          coalesce(v_row.accepted_terms_at, timezone('utc', now()))
        from public.sales_partner_seller_commission_terms_versions v
        where v.id = v_row.accepted_terms_version_id
          and v.organization_id = v_org
          and v.program_id = v_program;
        get diagnostics v_acceptances_bound = row_count;
      end if;
    else
      v_membership_status := 'pending_user';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'application', jsonb_build_object(
      'id', v_row.id,
      'status', v_row.status,
      'decided_at', v_row.decided_at
    ),
    'membership', case
      when v_decision <> 'approved' then null
      else jsonb_build_object(
        'id', v_membership_id,
        'seller_user_id', v_seller_uid,
        'status', v_membership_status,
        'acceptances_bound', v_acceptances_bound
      )
    end
  );
end;
$function$;

revoke all on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) from public, anon;
grant execute on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) to authenticated;

do $license_patch$
declare
  v_def text;
  v_old_decl text := 'v_price public.csp_product_variant_prices%rowtype;';
  v_new_decl text := 'v_price public.csp_product_variant_prices%rowtype;' || chr(10) || '  v_owner_auth uuid;';
  v_old_insert text := $old$
  if p_owner_user_id is not null then
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      v_program.id, p_owner_user_id, 'program_owner', 'active'
    )
    on conflict (program_id, seller_user_id) do update set
      role = 'program_owner',
      status = 'active',
      updated_at = now();
  end if;
$old$;
  v_new_insert text := $new$
  v_owner_auth := public._sp_canonical_auth_user_id(p_owner_user_id);
  if v_owner_auth is not null then
    insert into public.sales_partner_program_memberships (
      program_id, seller_user_id, role, status
    ) values (
      v_program.id, v_owner_auth, 'program_owner', 'active'
    )
    on conflict (program_id, seller_user_id) do update set
      role = 'program_owner',
      status = 'active',
      updated_at = now();
  end if;
$new$;
begin
  v_def := pg_get_functiondef('public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'::regprocedure);
  if position(v_old_decl in v_def) = 0 then
    raise exception 'license_writer_declare_mismatch' using errcode = 'P0001';
  end if;
  if position('p_owner_user_id, ''program_owner''' in v_def) = 0
     and position('p_owner_user_id, ''program_owner''' in replace(v_def, chr(10), ' ')) = 0 then
    -- Continue with exact block match below.
    null;
  end if;
  if position(v_old_insert in v_def) = 0 then
    raise exception 'license_writer_membership_block_mismatch' using errcode = 'P0001';
  end if;
  v_def := replace(v_def, v_old_decl, v_new_decl);
  v_def := replace(v_def, v_old_insert, v_new_insert);
  execute v_def;
end
$license_patch$;

commit;
