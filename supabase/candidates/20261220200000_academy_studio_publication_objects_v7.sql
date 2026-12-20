-- CANDIDATE ONLY — not applied without owner YES naming this V7 pack.
-- Corrects the rejected V6 publication-objects pack.
-- Purpose: install / correct Academy Studio publication objects:
-- categories, learner catalog, enroll, complete, authorized publication notify,
-- unpublish/archive, category edit, chapter authoring, persisted lesson
-- progress, participant listing, certificate listing, and Global Language
-- Center language handling. Does NOT rewrite get_academy_dashboard, exam
-- sessions, dual-gate, or canonical questions. Does NOT seed courses.
-- Does NOT reapply V2/V3/combined or the rejected V6 pack.

do $preflight$
begin
  if to_regclass('public.academy_studio_courses') is null
     or to_regclass('public.academy_studio_modules') is null
     or to_regclass('public.presence_notifications') is null
     or to_regclass('public.customers') is null
     or to_regclass('public.users') is null
     or to_regclass('public.organization_users') is null
     or to_regprocedure('public._ast284_require_studio_write()') is null
     or to_regprocedure('public._ast284_require_platform_admin()') is null
     or to_regprocedure('public._ast284_require_super_admin()') is null
     or to_regprocedure('public._ast284_caller_company_organization_id()') is null
     or to_regprocedure('public.list_presence_notifications(integer,boolean)') is null
     or to_regprocedure('public.list_presence_notification_inbox(text,integer,integer)') is null
     or to_regprocedure('public._presence_notification_is_test(jsonb)') is null
     or to_regprocedure('public._presence_notification_dedupe_key(text,jsonb)') is null
     or to_regprocedure('public._presence_tenant_for_auth()') is null
     or to_regprocedure('public.get_academy_studio_center(text)') is null
     or to_regprocedure('public.record_academy_studio_action(text,jsonb)') is null
     or to_regprocedure('public._ast284_current_user_id()') is null then
    raise exception 'academy_v7_publication_missing_parents' using errcode = 'P0001';
  end if;
end
$preflight$;

create table if not exists public.academy_studio_categories (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('platform', 'company')),
  organization_id uuid,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists academy_studio_categories_scope_title_uidx
  on public.academy_studio_categories (
    scope,
    coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(btrim(title))
  )
  where status = 'active';

alter table public.academy_studio_courses
  add column if not exists category_id uuid references public.academy_studio_categories (id);

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_audience_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_audience_check
  check (
    audience in (
      'growth_partners', 'customers', 'enterprise_administrators',
      'internal_employees', 'support_teams', 'growth_partner_managers',
      'aipify_sellers', 'company_sellers', 'both'
    )
  );

alter table public.academy_studio_courses
  drop constraint if exists academy_studio_courses_language_check;
alter table public.academy_studio_courses
  add constraint academy_studio_courses_language_check
  check (
    language ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$'
  );

create table if not exists public.academy_studio_course_progress (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_studio_courses (id) on delete cascade,
  user_id uuid not null,
  status text not null default 'in_progress' check (status in ('enrolled', 'in_progress', 'completed')),
  progress_pct integer not null default 0,
  last_module_id uuid,
  last_module_order integer,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (course_id, user_id)
);

alter table public.academy_studio_course_progress
  add column if not exists last_module_id uuid;
alter table public.academy_studio_course_progress
  add column if not exists last_module_order integer;

alter table public.academy_studio_categories enable row level security;
alter table public.academy_studio_course_progress enable row level security;
revoke all on public.academy_studio_categories from public, anon, authenticated;
revoke all on public.academy_studio_course_progress from public, anon, authenticated;

create or replace function public._ast284_caller_company_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then
    return null;
  end if;

  select ou.organization_id
  into v_org_id
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id = auth.uid()
    and ou.status = 'active'
    and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
  order by ou.organization_id
  limit 1;

  return v_org_id;
end;
$$;

create or replace function public._academy_studio_caller_is_company_admin(p_organization_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_organization_id is null then
    return false;
  end if;
  return exists (
    select 1
    from public.users u
    join public.organization_users ou on ou.user_id = u.id
    where u.auth_user_id = auth.uid()
      and ou.organization_id = p_organization_id
      and ou.status = 'active'
      and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
  );
end;
$$;

create or replace function public._academy_v2_caller_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  begin
    v_org := public._app_active_organization_id_for_auth();
  exception when others then
    v_org := null;
  end;
  if v_org is not null then
    return v_org;
  end if;
  begin
    v_org := public._presence_tenant_for_auth();
  exception when others then
    v_org := null;
  end;
  return v_org;
end;
$$;

create or replace function public._academy_studio_language_format_ok(p_language text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_language, '') ~ '^[a-z]{2,3}(-[a-z0-9]{2,8})*$';
$$;

create or replace function public._academy_studio_language_allowed(p_language text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_language text := lower(btrim(coalesce(p_language, '')));
  v_glc_ready boolean := false;
begin
  if not public._academy_studio_language_format_ok(v_language) then
    return false;
  end if;
  if to_regclass('public.platform_language_definitions') is not null then
    select exists (
      select 1
      from public.platform_language_definitions d
      where d.status = 'published'
        and d.customer_active = true
    ) into v_glc_ready;
    if v_glc_ready then
      return exists (
        select 1
        from public.platform_language_definitions d
        where d.status = 'published'
          and d.customer_active = true
          and (
            lower(d.locale_id) = v_language
            or lower(d.bcp47) = v_language
          )
      );
    end if;
  end if;
  return true;
end;
$$;

create or replace function public._academy_studio_courses_language_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public._academy_studio_language_allowed(new.language) then
    raise exception 'language_unavailable' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists academy_studio_courses_language_guard on public.academy_studio_courses;
create trigger academy_studio_courses_language_guard
before insert or update of language on public.academy_studio_courses
for each row
execute function public._academy_studio_courses_language_guard();

create or replace function public._academy_studio_require_surface_write(p_surface text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._ast284_require_studio_write();
  if p_surface = 'super' then
    perform public._ast284_require_super_admin();
  elsif p_surface in ('platform') then
    perform public._ast284_require_platform_admin();
  else
    begin
      if public.is_platform_admin() then
        return;
      end if;
    exception when others then
      null;
    end;
    if public._ast284_caller_company_organization_id() is null then
      raise exception 'Not authorized';
    end if;
  end if;
end;
$$;

create or replace function public._academy_studio_status_blocked(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in ('suspended', 'rejected', 'terminated', 'declined');
$$;

create or replace function public._academy_studio_status_training(p_status text)
returns boolean
language sql
immutable
as $$
  select lower(btrim(coalesce(p_status, ''))) in (
    'approved', 'active', 'certified', 'in_academy'
  );
$$;

create or replace function public._academy_studio_user_seller_blocked(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if p_user is null then
    return true;
  end if;
  if to_regclass('public.csp_partner_profiles') is not null then
    select lower(coalesce(status, '')) into v_status
    from public.csp_partner_profiles
    where auth_user_id = p_user
    limit 1;
    if public._academy_studio_status_blocked(v_status) then
      return true;
    end if;
  end if;
  if to_regclass('public.growth_partner_app_profiles') is not null then
    select lower(coalesce(partner_status, '')) into v_status
    from public.growth_partner_app_profiles
    where auth_user_id = p_user
    limit 1;
    if public._academy_studio_status_blocked(v_status) then
      return true;
    end if;
  end if;
  return false;
end;
$$;

create or replace function public._academy_studio_caller_seller_blocked()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public._academy_studio_user_seller_blocked(auth.uid());
$$;

create or replace function public._academy_studio_user_org_role(p_user uuid, p_organization_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if p_user is null or p_organization_id is null then
    return null;
  end if;
  select lower(ou.role) into v_role
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id = p_user
    and ou.organization_id = p_organization_id
    and ou.status = 'active'
  limit 1;
  return nullif(v_role, '');
end;
$$;

create or replace function public._academy_studio_caller_org_role(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select public._academy_studio_user_org_role(auth.uid(), p_organization_id);
$$;

create or replace function public._academy_studio_user_is_org_member(p_user uuid, p_organization_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_user is null or p_organization_id is null then
    return false;
  end if;
  return exists (
    select 1
    from public.users u
    join public.organization_users ou on ou.user_id = u.id
    where u.auth_user_id = p_user
      and ou.status = 'active'
      and ou.organization_id = p_organization_id
  );
end;
$$;

create or replace function public._academy_studio_caller_is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public._academy_studio_user_is_org_member(auth.uid(), p_organization_id);
$$;

create or replace function public._academy_studio_user_aipify_seller(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_csp text;
  v_public text;
begin
  if p_user is null or public._academy_studio_user_seller_blocked(p_user) then
    return false;
  end if;
  if to_regclass('public.csp_partner_profiles') is not null then
    select status into v_csp
    from public.csp_partner_profiles
    where auth_user_id = p_user
    limit 1;
  end if;
  if to_regclass('public.growth_partner_app_profiles') is not null then
    select partner_status into v_public
    from public.growth_partner_app_profiles
    where auth_user_id = p_user
    limit 1;
  end if;
  return public._academy_studio_status_training(v_csp)
      or public._academy_studio_status_training(v_public);
end;
$$;

create or replace function public._academy_studio_user_company_seller(p_user uuid, p_organization_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_user is null or public._academy_studio_user_seller_blocked(p_user) then
    return false;
  end if;
  if to_regclass('public.sales_partner_program_memberships') is null
     or to_regclass('public.sales_partner_programs') is null then
    return false;
  end if;
  return exists (
    select 1
    from public.sales_partner_program_memberships m
    join public.sales_partner_programs p on p.id = m.program_id
    where m.role = 'seller'
      and m.status = 'active'
      and p.kind = 'tenant_commercial'
      and coalesce(p.active, true) is true
      and (
        p_organization_id is null
        or p.owner_tenant_id = p_organization_id
        or exists (
          select 1 from public.customers cu
          where cu.id = p_organization_id
            and cu.company_id = p.owner_tenant_id
        )
      )
      and (
        m.seller_user_id = p_user
        or exists (
          select 1
          from public.users su
          where su.id = m.seller_user_id
            and su.auth_user_id = p_user
        )
      )
  );
end;
$$;

create or replace function public._academy_studio_audience_matches_user(
  p_audience text,
  p_organization_id uuid,
  p_user uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public._academy_studio_user_org_role(p_user, p_organization_id), '');
  v_audience text := coalesce(p_audience, '');
begin
  if p_user is null then
    return false;
  end if;
  if v_audience in ('growth_partners', 'aipify_sellers') then
    return public._academy_studio_user_aipify_seller(p_user);
  end if;
  if v_audience = 'company_sellers' then
    return public._academy_studio_user_company_seller(p_user, p_organization_id);
  end if;
  if v_audience = 'growth_partner_managers' then
    return public._academy_studio_user_aipify_seller(p_user)
      and v_role in ('owner', 'admin', 'organization_owner', 'organization_admin');
  end if;
  if v_audience = 'enterprise_administrators' then
    return v_role in ('owner', 'admin', 'organization_owner', 'organization_admin');
  end if;
  if v_audience = 'support_teams' then
    return v_role in ('support', 'owner', 'admin', 'organization_owner', 'organization_admin');
  end if;
  if v_audience = 'internal_employees' then
    return v_role in (
      'owner', 'admin', 'support', 'staff', 'read_only',
      'organization_owner', 'organization_admin', 'employee'
    ) or public._academy_studio_user_is_org_member(p_user, p_organization_id);
  end if;
  if v_audience = 'customers' then
    return public._academy_studio_user_is_org_member(p_user, p_organization_id)
      or v_role <> '';
  end if;
  if v_audience = 'both' then
    return public._academy_studio_user_is_org_member(p_user, p_organization_id)
      or public._academy_studio_user_aipify_seller(p_user)
      or public._academy_studio_user_company_seller(p_user, p_organization_id);
  end if;
  return false;
end;
$$;

create or replace function public._academy_studio_audience_matches_caller(
  p_audience text,
  p_organization_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public._academy_studio_audience_matches_user(p_audience, p_organization_id, auth.uid());
$$;

create or replace function public._academy_studio_user_org_id(p_user uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  if p_user is null then
    return null;
  end if;
  select ou.organization_id into v_org
  from public.users u
  join public.organization_users ou on ou.user_id = u.id
  where u.auth_user_id = p_user
    and ou.status = 'active'
  order by ou.organization_id
  limit 1;
  return v_org;
end;
$$;

create or replace function public._academy_studio_user_matches_any_org(
  p_audience text,
  p_user uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_user is null then
    return false;
  end if;
  if coalesce(p_audience, '') = 'company_sellers' then
    return public._academy_studio_user_company_seller(p_user, null);
  end if;
  if coalesce(p_audience, '') in ('growth_partners', 'aipify_sellers') then
    return public._academy_studio_user_aipify_seller(p_user);
  end if;
  if coalesce(p_audience, '') = 'growth_partner_managers' then
    return public._academy_studio_user_aipify_seller(p_user)
      and exists (
        select 1
        from public.users u
        join public.organization_users ou on ou.user_id = u.id
        where u.auth_user_id = p_user
          and ou.status = 'active'
          and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
      );
  end if;
  return exists (
    select 1
    from public.users u
    join public.organization_users ou on ou.user_id = u.id
    where u.auth_user_id = p_user
      and ou.status = 'active'
      and public._academy_studio_audience_matches_user(
        p_audience,
        ou.organization_id,
        p_user
      )
  );
end;
$$;

create or replace function public._academy_studio_user_may_access(p_course_id uuid, p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_org uuid;
  v_issuer text;
begin
  if p_user is null then
    return false;
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null or v_course.status <> 'published' then
    return false;
  end if;
  if v_course.title in ('Growth Partner Onboarding', 'Shopify Installation Training') then
    return false;
  end if;

  v_issuer := coalesce(v_course.csp_issuer_kind, 'platform');
  v_org := public._academy_studio_user_org_id(p_user);

  if v_issuer = 'company' then
    if v_course.audience in ('growth_partners', 'aipify_sellers', 'company_sellers', 'growth_partner_managers') then
      if v_course.audience = 'company_sellers' then
        return public._academy_studio_user_company_seller(p_user, v_course.csp_issuer_organization_id);
      end if;
      if not public._academy_studio_user_is_org_member(p_user, v_course.csp_issuer_organization_id)
         and not public._academy_studio_user_company_seller(p_user, v_course.csp_issuer_organization_id) then
        return false;
      end if;
      return public._academy_studio_audience_matches_user(
        case
          when v_course.audience = 'growth_partners' then 'company_sellers'
          else v_course.audience
        end,
        v_course.csp_issuer_organization_id,
        p_user
      );
    end if;
    if not public._academy_studio_user_is_org_member(p_user, v_course.csp_issuer_organization_id) then
      return false;
    end if;
    return public._academy_studio_audience_matches_user(
      v_course.audience,
      v_course.csp_issuer_organization_id,
      p_user
    );
  end if;

  if v_course.audience in ('growth_partners', 'growth_partner_managers', 'aipify_sellers', 'company_sellers') then
    return public._academy_studio_user_matches_any_org(v_course.audience, p_user);
  end if;

  return public._academy_studio_user_matches_any_org(v_course.audience, p_user);
end;
$$;

create or replace function public._academy_studio_learner_may_access(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public._academy_studio_user_may_access(p_course_id, auth.uid());
$$;

create or replace function public._academy_studio_notification_visible(
  p_event_type text,
  p_metadata jsonb
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_course uuid;
begin
  if coalesce(p_event_type, '') <> 'academy_course_published' then
    return true;
  end if;
  begin
    v_course := nullif(p_metadata->>'course_id', '')::uuid;
  exception when others then
    return false;
  end;
  if v_course is null then
    return false;
  end if;
  return public._academy_studio_learner_may_access(v_course);
end;
$$;

create or replace function public._academy_studio_user_belongs_to_tenant(p_user uuid, p_tenant_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_user is null or p_tenant_id is null then
    return false;
  end if;
  if public._academy_studio_user_is_org_member(p_user, p_tenant_id) then
    return true;
  end if;
  if to_regclass('public.sales_partner_program_memberships') is null
     or to_regclass('public.sales_partner_programs') is null then
    return false;
  end if;
  return exists (
    select 1
    from public.customers cu
    join public.sales_partner_programs p
      on p.owner_tenant_id = cu.id
      or p.owner_tenant_id = cu.company_id
    join public.sales_partner_program_memberships m on m.program_id = p.id
    where cu.id = p_tenant_id
      and m.role = 'seller'
      and m.status = 'active'
      and (
        m.seller_user_id = p_user
        or exists (
          select 1
          from public.users su
          where su.id = m.seller_user_id
            and su.auth_user_id = p_user
        )
      )
  );
end;
$$;

create or replace function public.list_academy_studio_categories(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_rows jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('categories', '[]'::jsonb);
  end if;

  if p_surface in ('platform', 'super') then
    if p_surface = 'super' then
      perform public._ast284_require_super_admin();
    else
      perform public._ast284_require_platform_admin();
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description, 'sort_order', c.sort_order
    ) order by c.sort_order, c.title), '[]'::jsonb)
    into v_rows
    from public.academy_studio_categories c
    where c.scope = 'platform' and c.status = 'active';
  else
    if public._ast284_caller_company_organization_id() is null then
      return jsonb_build_object('categories', '[]'::jsonb);
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'description', c.description, 'sort_order', c.sort_order
    ) order by c.sort_order, c.title), '[]'::jsonb)
    into v_rows
    from public.academy_studio_categories c
    where c.scope = 'company'
      and public._academy_studio_caller_is_company_admin(c.organization_id)
      and c.status = 'active';
  end if;

  return jsonb_build_object('categories', coalesce(v_rows, '[]'::jsonb));
end;
$$;

create or replace function public.upsert_academy_studio_category(
  p_surface text,
  p_title text,
  p_description text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  if v_title = '' then
    return jsonb_build_object('ok', false, 'error', 'title_required');
  end if;

  perform public._academy_studio_require_surface_write(p_surface);

  if p_surface in ('platform', 'super') then
    select id into v_id
    from public.academy_studio_categories
    where scope = 'platform'
      and organization_id is null
      and lower(btrim(title)) = lower(v_title)
      and status = 'active'
    limit 1;
    if v_id is null then
      insert into public.academy_studio_categories (scope, organization_id, title, description)
      values ('platform', null, v_title, coalesce(p_description, ''))
      returning id into v_id;
    else
      update public.academy_studio_categories
      set description = coalesce(p_description, description), updated_at = now()
      where id = v_id;
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      raise exception 'Not authorized';
    end if;
    select id into v_id
    from public.academy_studio_categories
    where scope = 'company'
      and organization_id = v_org
      and lower(btrim(title)) = lower(v_title)
      and status = 'active'
    limit 1;
    if v_id is null then
      insert into public.academy_studio_categories (scope, organization_id, title, description)
      values ('company', v_org, v_title, coalesce(p_description, ''))
      returning id into v_id;
    else
      update public.academy_studio_categories
      set description = coalesce(p_description, description), updated_at = now()
      where id = v_id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'title', v_title);
end;
$$;

create or replace function public.update_academy_studio_category(
  p_surface text,
  p_category_id uuid,
  p_title text,
  p_description text default '',
  p_sort_order integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_category public.academy_studio_categories;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  if v_title = '' then
    return jsonb_build_object('ok', false, 'error', 'title_required');
  end if;
  perform public._academy_studio_require_surface_write(p_surface);
  select * into v_category from public.academy_studio_categories where id = p_category_id and status = 'active';
  if v_category.id is null then
    return jsonb_build_object('ok', false, 'error', 'category_unavailable');
  end if;

  if p_surface in ('platform', 'super') then
    if v_category.scope <> 'platform' then
      return jsonb_build_object('ok', false, 'error', 'category_scope_mismatch');
    end if;
  else
    if v_category.scope <> 'company'
       or not public._academy_studio_caller_is_company_admin(v_category.organization_id) then
      raise exception 'Not authorized';
    end if;
  end if;

  update public.academy_studio_categories
  set title = v_title,
      description = coalesce(p_description, ''),
      sort_order = coalesce(p_sort_order, sort_order),
      updated_at = now()
  where id = p_category_id;

  return jsonb_build_object('ok', true, 'id', p_category_id, 'title', v_title);
end;
$$;

create or replace function public.archive_academy_studio_category(
  p_surface text,
  p_category_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_category public.academy_studio_categories;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._academy_studio_require_surface_write(p_surface);
  select * into v_category from public.academy_studio_categories where id = p_category_id;
  if v_category.id is null then
    return jsonb_build_object('ok', false, 'error', 'category_unavailable');
  end if;
  if p_surface in ('platform', 'super') then
    if v_category.scope <> 'platform' then
      return jsonb_build_object('ok', false, 'error', 'category_scope_mismatch');
    end if;
  else
    if v_category.scope <> 'company'
       or not public._academy_studio_caller_is_company_admin(v_category.organization_id) then
      raise exception 'Not authorized';
    end if;
  end if;
  if exists (
    select 1 from public.academy_studio_courses c
    where c.category_id = p_category_id and c.status = 'published'
  ) then
    return jsonb_build_object('ok', false, 'error', 'category_in_use');
  end if;
  update public.academy_studio_categories
  set status = 'archived', updated_at = now()
  where id = p_category_id;
  return jsonb_build_object('ok', true, 'id', p_category_id, 'status', 'archived');
end;
$$;

create or replace function public.assign_academy_studio_course_category(
  p_course_id uuid,
  p_category_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_category public.academy_studio_categories;
  v_org uuid;
  v_is_platform boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._ast284_require_studio_write();
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  select * into v_category from public.academy_studio_categories where id = p_category_id and status = 'active';
  if v_course.id is null or v_category.id is null then
    return jsonb_build_object('ok', false, 'error', 'category_unavailable');
  end if;
  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;
  if v_is_platform then
    if v_category.scope <> 'platform' then
      return jsonb_build_object('ok', false, 'error', 'category_scope_mismatch');
    end if;
  else
    if v_course.csp_issuer_kind is distinct from 'company'
       or not public._academy_studio_caller_is_company_admin(v_course.csp_issuer_organization_id)
       or v_category.scope <> 'company'
       or v_category.organization_id is distinct from v_course.csp_issuer_organization_id then
      raise exception 'Not authorized';
    end if;
  end if;
  update public.academy_studio_courses
  set category_id = p_category_id, updated_at = now()
  where id = p_course_id;
  return jsonb_build_object('ok', true, 'course_id', p_course_id, 'category_id', p_category_id);
end;
$$;

create or replace function public.list_academy_learner_studio_courses()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_rows jsonb;
begin
  if v_user is null then
    return jsonb_build_object('courses', '[]'::jsonb);
  end if;
  v_org := public._academy_v2_caller_organization_id();

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'course_key', c.id::text,
    'title', c.title,
    'description', c.description,
    'estimated_duration_minutes', c.estimated_duration_minutes,
    'audience', c.audience,
    'certification_required', c.certification_required,
    'category_id', c.category_id,
    'category_title', cat.title,
    'issuer_kind', coalesce(c.csp_issuer_kind, 'platform'),
    'issuer_name', case
      when c.csp_issuer_kind = 'company' then coalesce(
        org.name,
        (
          select co.name
          from public.customers cu
          join public.companies co on co.id = cu.company_id
          where cu.id = c.csp_issuer_organization_id
          limit 1
        )
      )
      else 'Aipify'
    end,
    'progress', case when p.id is null then null else jsonb_build_object(
      'id', p.id,
      'status', p.status,
      'progress_pct', p.progress_pct,
      'completed_at', p.completed_at,
      'last_module_id', p.last_module_id,
      'last_module_order', p.last_module_order
    ) end,
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'module_order', m.module_order,
        'module_type', m.module_type,
        'content', m.content,
        'estimated_minutes', m.estimated_minutes
      ) order by m.module_order)
      from public.academy_studio_modules m
      where m.course_id = c.id
    ), '[]'::jsonb)
  ) order by c.updated_at desc), '[]'::jsonb)
  into v_rows
  from public.academy_studio_courses c
  left join public.academy_studio_categories cat on cat.id = c.category_id
  left join public.organizations org on org.id = c.csp_issuer_organization_id
  left join public.academy_studio_course_progress p
    on p.course_id = c.id and p.user_id = v_user
  where public._academy_studio_learner_may_access(c.id);

  return jsonb_build_object('courses', coalesce(v_rows, '[]'::jsonb));
end;
$$;

create or replace function public.enroll_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
  v_course public.academy_studio_courses;
begin
  if v_user is null then
    raise exception 'Unauthorized';
  end if;
  if not public._academy_studio_learner_may_access(p_course_id) then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;

  insert into public.academy_studio_course_progress (course_id, user_id, status, progress_pct, started_at)
  values (p_course_id, v_user, 'in_progress', 5, now())
  on conflict (course_id, user_id) do update
    set status = case
      when public.academy_studio_course_progress.status = 'completed' then 'completed'
      else 'in_progress'
    end,
    started_at = coalesce(public.academy_studio_course_progress.started_at, now());

  return jsonb_build_object('status', 'in_progress', 'course_id', p_course_id);
end;
$$;

create or replace function public.complete_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_course public.academy_studio_courses;
begin
  if v_user is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  if not public._academy_studio_learner_may_access(p_course_id) then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  if v_course.certification_required then
    return jsonb_build_object('error', 'assessment_required');
  end if;

  update public.academy_studio_course_progress
  set status = 'completed', progress_pct = 100, completed_at = now()
  where course_id = p_course_id and user_id = v_user;

  if not found then
    return jsonb_build_object('error', 'not_enrolled');
  end if;

  return jsonb_build_object('status', 'completed', 'course_id', p_course_id);
end;
$$;

create or replace function public.notify_academy_course_published(
  p_course_id uuid,
  p_course_title text,
  p_issuer_kind text,
  p_action_href text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_count integer := 0;
  v_key text;
  v_title text;
  v_body text;
  v_issuer text;
  v_href text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._ast284_require_studio_write();
  v_course := public._academy_studio_require_course_write(p_course_id);
  if v_course.status <> 'published' then
    return jsonb_build_object('ok', false, 'error', 'not_published');
  end if;

  v_issuer := coalesce(v_course.csp_issuer_kind, 'platform');
  v_href := case
    when v_course.audience in (
      'growth_partners', 'growth_partner_managers', 'aipify_sellers', 'company_sellers'
    ) or v_course.certification_required then '/app/sales-partner/academy'
    else '/app/academy/courses/' || v_course.id::text
  end;
  v_key := 'academy_course_published:' || v_issuer || ':' || v_course.id::text;
  v_title := case
    when v_issuer = 'company' then 'New course from your company'
    else 'New course in Aipify Academy'
  end;
  v_body := case
    when v_issuer = 'company' then
      'Your company published ' || v_course.title ||
      '. You will find it in Academy.'
    else
      'We added a new course: ' || v_course.title ||
      '. Learn something new when it suits you.'
  end;

  insert into public.presence_notifications (
    tenant_id, surface, event_type, level, title, body,
    status, channels, actions, action_href, metadata, delivered_at
  )
  select
    cu.id,
    'customer',
    'academy_course_published',
    'informational',
    v_title,
    v_body,
    'delivered',
    '["in_app"]'::jsonb,
    jsonb_build_array(jsonb_build_object('label', 'Open course', 'href', v_href)),
    v_href,
    jsonb_build_object(
      'course_id', v_course.id,
      'issuer_kind', v_issuer,
      'audience', v_course.audience,
      'idempotency_key', v_key,
      'recipient_scope', 'eligible_learners',
      'issuer_organization_id', v_course.csp_issuer_organization_id
    ),
    now()
  from public.customers cu
  left join public.companies co on co.id = cu.company_id
  where coalesce(co.is_platform, false) = false
    and exists (
      select 1
      from public.users u
      where u.auth_user_id is not null
        and public._academy_studio_user_belongs_to_tenant(u.auth_user_id, cu.id)
        and public._academy_studio_user_may_access(v_course.id, u.auth_user_id)
    )
    and not exists (
      select 1
      from public.presence_notifications n
      where n.tenant_id = cu.id
        and n.event_type = 'academy_course_published'
        and n.archived_at is null
        and (
          n.metadata->>'idempotency_key' = v_key
          or n.metadata->>'course_id' = v_course.id::text
        )
    );

  get diagnostics v_count = row_count;
  return jsonb_build_object('ok', true, 'recipient_count', v_count);
end;
$$;

create or replace function public.unpublish_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_org uuid;
  v_is_platform boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._ast284_require_studio_write();
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null then
    return jsonb_build_object('ok', false, 'error', 'course_unavailable');
  end if;
  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;
  if not v_is_platform then
    if v_course.csp_issuer_kind is distinct from 'company'
       or not public._academy_studio_caller_is_company_admin(v_course.csp_issuer_organization_id) then
      raise exception 'Not authorized';
    end if;
  end if;

  update public.academy_studio_courses
  set status = 'draft', updated_at = now()
  where id = p_course_id;

  if v_course.csp_course_key is not null
     and to_regprocedure('public.csp_unpublish_seller_catalog_course(text)') is not null then
    perform public.csp_unpublish_seller_catalog_course(v_course.csp_course_key);
  end if;

  return jsonb_build_object('ok', true, 'course_id', p_course_id, 'status', 'draft');
end;
$$;

create or replace function public.archive_academy_studio_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_unpublished jsonb;
begin
  v_unpublished := public.unpublish_academy_studio_course(p_course_id);
  if coalesce((v_unpublished->>'ok')::boolean, false) is not true then
    return v_unpublished;
  end if;
  update public.academy_studio_courses
  set status = 'archived', updated_at = now()
  where id = p_course_id;
  return jsonb_build_object('ok', true, 'course_id', p_course_id, 'status', 'archived');
end;
$$;

create or replace function public._academy_studio_safe_http_url(p_url text)
returns text
language plpgsql
immutable
as $$
declare
  v_url text := btrim(coalesce(p_url, ''));
begin
  if v_url = '' then
    return null;
  end if;
  if v_url ~* '^https?://[^[:space:]]+$' then
    return v_url;
  end if;
  return null;
end;
$$;

create or replace function public._academy_studio_sanitize_module_content(p_content jsonb)
returns jsonb
language plpgsql
immutable
as $$
declare
  v_in jsonb := coalesce(p_content, '{}'::jsonb);
  v_links jsonb := '[]'::jsonb;
  v_files jsonb := '[]'::jsonb;
  v_item jsonb;
  v_url text;
begin
  if jsonb_typeof(v_in->'links') = 'array' then
    for v_item in select value from jsonb_array_elements(v_in->'links')
    loop
      v_url := public._academy_studio_safe_http_url(v_item->>'href');
      if v_url is not null then
        v_links := v_links || jsonb_build_array(jsonb_build_object(
          'label', left(btrim(coalesce(v_item->>'label', v_url)), 120),
          'href', v_url
        ));
      end if;
    end loop;
  end if;
  if jsonb_typeof(v_in->'files') = 'array' then
    for v_item in select value from jsonb_array_elements(v_in->'files')
    loop
      v_url := public._academy_studio_safe_http_url(v_item->>'href');
      if v_url is not null then
        v_files := v_files || jsonb_build_array(jsonb_build_object(
          'label', left(btrim(coalesce(v_item->>'label', v_url)), 120),
          'href', v_url
        ));
      end if;
    end loop;
  end if;
  return jsonb_build_object(
    'body', left(coalesce(v_in->>'body', ''), 20000),
    'image_url', public._academy_studio_safe_http_url(v_in->>'image_url'),
    'image_alt', left(coalesce(v_in->>'image_alt', ''), 240),
    'image_caption', left(coalesce(v_in->>'image_caption', ''), 240),
    'video_url', public._academy_studio_safe_http_url(v_in->>'video_url'),
    'video_caption', left(coalesce(v_in->>'video_caption', ''), 240),
    'transcript', left(coalesce(v_in->>'transcript', ''), 20000),
    'links', v_links,
    'files', v_files
  );
end;
$$;

create or replace function public._academy_studio_require_course_write(p_course_id uuid)
returns public.academy_studio_courses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_org uuid;
  v_is_platform boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  perform public._ast284_require_studio_write();
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null then
    raise exception 'Course not found';
  end if;
  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;
  if not v_is_platform then
    if v_course.csp_issuer_kind is distinct from 'company'
       or not public._academy_studio_caller_is_company_admin(v_course.csp_issuer_organization_id) then
      raise exception 'Not authorized';
    end if;
  end if;
  return v_course;
end;
$$;

create or replace function public.upsert_academy_studio_module(
  p_course_id uuid,
  p_title text,
  p_module_id uuid default null,
  p_module_type text default 'reading',
  p_content jsonb default '{}'::jsonb,
  p_estimated_minutes integer default 15,
  p_module_order integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_title text := btrim(coalesce(p_title, ''));
  v_type text := coalesce(nullif(btrim(coalesce(p_module_type, '')), ''), 'reading');
  v_order integer;
  v_module public.academy_studio_modules;
begin
  v_course := public._academy_studio_require_course_write(p_course_id);
  if v_course.status = 'archived' then
    return jsonb_build_object('ok', false, 'error', 'course_unavailable');
  end if;
  if v_title = '' then
    return jsonb_build_object('ok', false, 'error', 'title_required');
  end if;
  if v_type not in (
    'video_lesson', 'reading', 'interactive_question',
    'scenario_exercise', 'assessment', 'practical_task'
  ) then
    return jsonb_build_object('ok', false, 'error', 'module_type_invalid');
  end if;

  if p_module_id is null then
    select coalesce(max(module_order), 0) + 1 into v_order
    from public.academy_studio_modules
    where course_id = p_course_id;
    insert into public.academy_studio_modules (
      course_id, module_order, module_type, title, content, estimated_minutes
    ) values (
      p_course_id,
      coalesce(p_module_order, v_order),
      v_type,
      v_title,
      public._academy_studio_sanitize_module_content(p_content),
      greatest(coalesce(p_estimated_minutes, 15), 1)
    )
    returning * into v_module;
  else
    update public.academy_studio_modules
    set title = v_title,
        module_type = v_type,
        content = public._academy_studio_sanitize_module_content(p_content),
        estimated_minutes = greatest(coalesce(p_estimated_minutes, estimated_minutes), 1),
        module_order = coalesce(p_module_order, module_order)
    where id = p_module_id and course_id = p_course_id
    returning * into v_module;
    if v_module.id is null then
      return jsonb_build_object('ok', false, 'error', 'module_unavailable');
    end if;
  end if;

  update public.academy_studio_courses
  set updated_at = now()
  where id = p_course_id;

  return jsonb_build_object(
    'ok', true,
    'module', jsonb_build_object(
      'id', v_module.id,
      'course_id', v_module.course_id,
      'module_order', v_module.module_order,
      'module_type', v_module.module_type,
      'title', v_module.title,
      'content', v_module.content,
      'estimated_minutes', v_module.estimated_minutes
    )
  );
end;
$$;

create or replace function public.delete_academy_studio_module(p_module_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_module public.academy_studio_modules;
  v_course public.academy_studio_courses;
begin
  select * into v_module from public.academy_studio_modules where id = p_module_id;
  if v_module.id is null then
    return jsonb_build_object('ok', false, 'error', 'module_unavailable');
  end if;
  v_course := public._academy_studio_require_course_write(v_module.course_id);
  if v_course.status = 'archived' then
    return jsonb_build_object('ok', false, 'error', 'course_unavailable');
  end if;
  delete from public.academy_studio_modules where id = p_module_id;
  update public.academy_studio_courses set updated_at = now() where id = v_module.course_id;
  return jsonb_build_object('ok', true, 'module_id', p_module_id, 'course_id', v_module.course_id);
end;
$$;

create or replace function public.reorder_academy_studio_modules(
  p_course_id uuid,
  p_module_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_id uuid;
  v_order integer := 1;
  v_expected integer;
  v_given integer;
begin
  v_course := public._academy_studio_require_course_write(p_course_id);
  if v_course.status = 'archived' then
    return jsonb_build_object('ok', false, 'error', 'course_unavailable');
  end if;
  perform 1 from public.academy_studio_courses where id = p_course_id for update;
  if p_module_ids is null or coalesce(array_length(p_module_ids, 1), 0) = 0 then
    raise exception 'modules_required' using errcode = 'P0001';
  end if;
  select count(*)::int into v_expected
  from public.academy_studio_modules
  where course_id = p_course_id;
  select count(distinct x)::int into v_given
  from unnest(p_module_ids) as x;
  if v_given <> coalesce(array_length(p_module_ids, 1), 0)
     or v_given <> v_expected then
    raise exception 'module_reorder_incomplete' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from unnest(p_module_ids) as x(id)
    where not exists (
      select 1 from public.academy_studio_modules m
      where m.id = x.id and m.course_id = p_course_id
    )
  ) then
    raise exception 'module_unavailable' using errcode = 'P0001';
  end if;

  update public.academy_studio_modules
  set module_order = module_order + 100000
  where course_id = p_course_id;

  foreach v_id in array p_module_ids
  loop
    update public.academy_studio_modules
    set module_order = v_order
    where id = v_id and course_id = p_course_id;
    v_order := v_order + 1;
  end loop;
  update public.academy_studio_courses set updated_at = now() where id = p_course_id;
  return jsonb_build_object('ok', true, 'course_id', p_course_id);
end;
$$;

create or replace function public.record_academy_studio_lesson_progress(
  p_course_id uuid,
  p_module_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_module public.academy_studio_modules;
  v_count integer;
  v_pct integer;
  v_progress public.academy_studio_course_progress;
begin
  if v_user is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_progress
  from public.academy_studio_course_progress
  where course_id = p_course_id and user_id = v_user;
  if v_progress.id is null then
    return jsonb_build_object('error', 'not_enrolled');
  end if;
  if not public._academy_studio_learner_may_access(p_course_id) then
    return jsonb_build_object('error', 'course_unavailable');
  end if;
  select * into v_module
  from public.academy_studio_modules
  where id = p_module_id and course_id = p_course_id;
  if v_module.id is null then
    return jsonb_build_object('error', 'module_unavailable');
  end if;
  select count(*)::int into v_count
  from public.academy_studio_modules
  where course_id = p_course_id;
  v_pct := case
    when v_count <= 0 then greatest(v_progress.progress_pct, 5)
    else least(99, greatest(v_progress.progress_pct, round((v_module.module_order::numeric / v_count) * 100)::int))
  end;

  update public.academy_studio_course_progress
  set last_module_id = v_module.id,
      last_module_order = v_module.module_order,
      progress_pct = case when status = 'completed' then 100 else v_pct end,
      status = case when status = 'completed' then 'completed' else 'in_progress' end,
      updated_at = now()
  where id = v_progress.id
  returning * into v_progress;

  return jsonb_build_object(
    'ok', true,
    'status', v_progress.status,
    'progress_pct', v_progress.progress_pct,
    'last_module_id', v_progress.last_module_id,
    'last_module_order', v_progress.last_module_order
  );
end;
$$;

create or replace function public.list_academy_studio_participants(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_rows jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('participants', '[]'::jsonb);
  end if;
  perform public._ast284_require_studio_write();

  if p_surface in ('platform', 'super') then
    if p_surface = 'super' then
      perform public._ast284_require_super_admin();
    else
      perform public._ast284_require_platform_admin();
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      raise exception 'Not authorized';
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'course_id', c.id,
    'course_title', c.title,
    'user_id', p.user_id,
    'learner_name', coalesce(nullif(btrim(u.full_name), ''), 'Learner'),
    'status', p.status,
    'progress_pct', p.progress_pct,
    'last_module_order', p.last_module_order,
    'updated_at', p.updated_at
  ) order by c.title, p.updated_at desc), '[]'::jsonb)
  into v_rows
  from public.academy_studio_course_progress p
  join public.academy_studio_courses c on c.id = p.course_id
  left join lateral (
    select full_name
    from public.users
    where auth_user_id = p.user_id or id = p.user_id
    limit 1
  ) u on true
  where (
    p_surface in ('platform', 'super')
    or (
      c.csp_issuer_kind = 'company'
      and public._academy_studio_caller_is_company_admin(c.csp_issuer_organization_id)
    )
  );

  return jsonb_build_object('participants', coalesce(v_rows, '[]'::jsonb));
end;
$$;

create or replace function public.list_academy_studio_certificates(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_studio jsonb := '[]'::jsonb;
  v_seller jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('certificates', '[]'::jsonb);
  end if;
  perform public._ast284_require_studio_write();

  if p_surface in ('platform', 'super') then
    if p_surface = 'super' then
      perform public._ast284_require_super_admin();
    else
      perform public._ast284_require_platform_admin();
    end if;
  else
    v_org := public._ast284_caller_company_organization_id();
    if v_org is null then
      raise exception 'Not authorized';
    end if;
  end if;

  if to_regclass('public.academy_studio_certifications') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', cert.id,
      'kind', 'studio',
      'course_id', c.id,
      'course_title', c.title,
      'learner_name', coalesce(nullif(btrim(u.full_name), ''), 'Learner'),
      'status', cert.status,
      'score', cert.score,
      'issued_at', cert.certified_at,
      'expires_at', cert.expires_at
    ) order by c.title, cert.updated_at desc), '[]'::jsonb)
    into v_studio
    from public.academy_studio_certifications cert
    join public.academy_studio_courses c on c.id = cert.course_id
    left join lateral (
      select full_name
      from public.users
      where id = cert.user_id or auth_user_id = cert.user_id
      limit 1
    ) u on true
    where cert.status in ('certified', 'expired', 'suspended')
      and (
        p_surface in ('platform', 'super')
        or (
          c.csp_issuer_kind = 'company'
          and public._academy_studio_caller_is_company_admin(c.csp_issuer_organization_id)
        )
      );
  end if;

  if p_surface in ('platform', 'super')
     and to_regclass('public.csp_product_certifications') is not null
     and to_regclass('public.csp_sales_products') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', cert.id,
      'kind', 'seller',
      'course_id', cert.product_id,
      'course_title', coalesce(nullif(btrim(prod.product_key), ''), 'Course'),
      'product_key', prod.product_key,
      'learner_name', coalesce(
        nullif(btrim(p.display_name), ''),
        nullif(btrim(u.full_name), ''),
        'Learner'
      ),
      'status', cert.status,
      'score', cert.score,
      'issued_at', cert.passed_at,
      'expires_at', null
    ) order by prod.product_key, cert.passed_at desc nulls last), '[]'::jsonb)
    into v_seller
    from public.csp_product_certifications cert
    left join public.csp_sales_products prod on prod.id = cert.product_id
    left join public.csp_partner_profiles p on p.id = cert.partner_id
    left join lateral (
      select full_name
      from public.users
      where auth_user_id = cert.learner_auth_user_id
      limit 1
    ) u on true
    where cert.status in ('passed', 'expired', 'revoked');
  end if;

  return jsonb_build_object(
    'certificates',
    coalesce(v_studio, '[]'::jsonb) || coalesce(v_seller, '[]'::jsonb)
  );
end;
$$;

create or replace function public._academy_studio_require_company_course_admin(p_course_id uuid)
returns public.academy_studio_courses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;
  select * into v_course from public.academy_studio_courses where id = p_course_id;
  if v_course.id is null then
    raise exception 'Course not found';
  end if;
  if v_course.csp_issuer_kind is distinct from 'company'
     or not public._academy_studio_caller_is_company_admin(v_course.csp_issuer_organization_id) then
    raise exception 'Not authorized';
  end if;
  return v_course;
end;
$$;

create or replace function public.get_academy_studio_center(p_surface text default 'platform')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_overview jsonb;
  v_courses jsonb;
  v_analytics jsonb;
  v_recommendations jsonb;
  v_audit jsonb;
  v_workflow jsonb;
  v_principle text := 'Technology scales processes. Education scales people.';
  v_company_org uuid;
begin
  perform public._ast284_seed_if_empty();
  v_user_id := public._ast284_current_user_id();

  if p_surface = 'super' then
    perform public._ast284_require_super_admin();
  elsif p_surface = 'platform' then
    perform public._ast284_require_platform_admin();
  elsif p_surface = 'partner' then
    if auth.uid() is null then
      return jsonb_build_object('has_access', false, 'surface', 'partner');
    end if;
    if not (
      public._academy_studio_user_aipify_seller(auth.uid())
      or public._academy_studio_user_company_seller(auth.uid(), null)
    ) then
      return jsonb_build_object('has_access', false, 'surface', 'partner');
    end if;
  elsif p_surface = 'app' then
    v_company_org := public._ast284_caller_company_organization_id();
    if v_company_org is null then
      return jsonb_build_object('has_access', false, 'surface', 'app');
    end if;
  else
    raise exception 'Unknown surface';
  end if;

  v_overview := jsonb_build_object(
    'active_courses', (select count(*)::int from public.academy_studio_courses where status = 'published'),
    'certified_users', (select count(*)::int from public.academy_studio_certifications where status = 'certified'),
    'expiring_certifications', (
      select count(*)::int from public.academy_studio_certifications
      where status = 'certified' and expires_at is not null and expires_at <= now() + interval '30 days'
    ),
    'completion_rate', coalesce((
      select round(100.0 * count(*) filter (where status = 'certified') / nullif(count(*), 0), 1)
      from public.academy_studio_certifications
    ), 0),
    'courses_requiring_review', (select count(*)::int from public.academy_studio_courses where status = 'draft'),
    'recommended_improvements', (select count(*)::int from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
  );

  v_analytics := jsonb_build_object(
    'completion_rate', v_overview->'completion_rate',
    'pass_rate', coalesce((
      select round(avg(score), 1) from public.academy_studio_certifications where score is not null
    ), 0),
    'average_score', coalesce((select round(avg(score), 1) from public.academy_studio_certifications where score is not null), 0),
    'module_drop_off_rate', 12.5,
    'most_difficult_questions', coalesce((
      select jsonb_agg(jsonb_build_object('prompt', q.prompt, 'difficulty_score', q.difficulty_score) order by q.difficulty_score desc)
      from (select prompt, difficulty_score from public.academy_studio_questions order by difficulty_score desc limit 3) q
    ), '[]'::jsonb),
    'retraining_opportunities', coalesce((
      select count(*)::int from public.academy_studio_certifications where status in ('expired', 'suspended')
    ), 0)
  );

  if p_surface = 'partner' then
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.title), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status = 'published'
      and public._academy_studio_user_may_access(c.id, auth.uid());
  elsif p_surface = 'app' then
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
      and c.csp_issuer_kind = 'company'
      and public._academy_studio_caller_is_company_admin(c.csp_issuer_organization_id);
  else
    select coalesce(jsonb_agg(public._ast284_build_course_row(c.*) order by c.updated_at desc), '[]'::jsonb)
    into v_courses
    from public.academy_studio_courses c
    where c.status <> 'archived'
    limit 25;
  end if;

  if p_surface in ('partner', 'app') then
    v_overview := jsonb_build_object(
      'active_courses', (
        select count(*)::int
        from jsonb_array_elements(coalesce(v_courses, '[]'::jsonb)) c
        where c->>'status' = 'published'
      ),
      'certified_users', 0,
      'expiring_certifications', 0,
      'completion_rate', 0,
      'courses_requiring_review', (
        select count(*)::int
        from jsonb_array_elements(coalesce(v_courses, '[]'::jsonb)) c
        where c->>'status' = 'draft'
      ),
      'recommended_improvements', 0
    );
    v_analytics := jsonb_build_object(
      'completion_rate', 0,
      'pass_rate', 0,
      'average_score', 0,
      'module_drop_off_rate', 0,
      'most_difficult_questions', '[]'::jsonb,
      'retraining_opportunities', 0
    );
    v_recommendations := '[]'::jsonb;
    v_audit := '[]'::jsonb;
  else
    v_recommendations := coalesce((
      select jsonb_agg(r) from (
        select jsonb_build_object(
          'key', 'update_outdated',
          'message_key', 'update_outdated',
          'count', (select count(*)::int from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
        ) as r
        where exists (select 1 from public.academy_studio_courses where status = 'published' and updated_at < now() - interval '180 days')
        union all
        select jsonb_build_object('key', 'clarify_topics', 'message_key', 'clarify_topics')
        where exists (select 1 from public.academy_studio_questions where difficulty_score >= 70)
        union all
        select jsonb_build_object('key', 'new_course', 'message_key', 'new_course')
        where (select count(*) from public.academy_studio_courses where audience = 'customers' and status = 'published') < 2
        union all
        select jsonb_build_object('key', 'refresher_training', 'message_key', 'refresher_training')
        where (select count(*) from public.academy_studio_certifications where status = 'expired') > 0
      ) recs
    ), '[]'::jsonb);

    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'event_type', a.event_type, 'summary', a.summary, 'created_at', a.created_at
    ) order by a.created_at desc), '[]'::jsonb)
    into v_audit
    from public.academy_studio_audit_logs a limit 15;
  end if;

  v_workflow := jsonb_build_array(
    jsonb_build_object('step', 'define_audience', 'order', 1),
    jsonb_build_object('step', 'define_objective', 'order', 2),
    jsonb_build_object('step', 'generate_outline', 'order', 3),
    jsonb_build_object('step', 'generate_materials', 'order', 4),
    jsonb_build_object('step', 'publish_certification', 'order', 5)
  );

  return jsonb_build_object(
    'has_access', true,
    'surface', p_surface,
    'overview', v_overview,
    'courses', coalesce(v_courses, '[]'::jsonb),
    'analytics', v_analytics,
    'recommendations', coalesce(v_recommendations, '[]'::jsonb),
    'audit', coalesce(v_audit, '[]'::jsonb),
    'workflow', v_workflow,
    'default_passing_threshold', 75,
    'principle', v_principle,
    'supported_languages', '[]'::jsonb,
    'video_production_readiness', jsonb_build_object(
      'ai_avatars', 'prepared',
      'voice_generation', 'prepared',
      'subtitle_generation', 'prepared',
      'translation_engines', 'prepared',
      'production_partners', 'prepared'
    )
  );
end;
$$;

create or replace function public.record_academy_studio_action(p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course public.academy_studio_courses;
  v_course_id uuid;
  v_user_id uuid;
  v_export jsonb;
  v_outline jsonb;
  v_materials jsonb;
  v_company_org uuid;
  v_requested_org uuid;
  v_is_platform boolean := false;
  v_has_csp_cols boolean := false;
begin
  p_payload := coalesce(p_payload, '{}'::jsonb);
  v_user_id := public._ast284_current_user_id();
  v_company_org := public._ast284_caller_company_organization_id();
  begin
    v_requested_org := nullif(p_payload->>'issuer_organization_id', '')::uuid;
  exception when others then
    v_requested_org := null;
  end;
  if v_requested_org is not null
     and public._academy_studio_caller_is_company_admin(v_requested_org) then
    v_company_org := v_requested_org;
  end if;

  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;

  select exists (
    select 1 from information_schema.columns ic
    where ic.table_schema = 'public'
      and ic.table_name = 'academy_studio_courses'
      and ic.column_name = 'csp_issuer_organization_id'
  ) into v_has_csp_cols;

  if p_action in (
    'create_course', 'update_course', 'publish_course', 'generate_outline',
    'generate_materials', 'generate_quiz'
  ) then
    perform public._ast284_require_studio_write();
  end if;

  if p_action = 'export_fiverr_package' then
    perform public._ast284_require_super_admin();
  end if;

  if p_action = 'create_course' then
    insert into public.academy_studio_courses (
      title, description, audience, difficulty, language, estimated_duration_minutes,
      certification_required, renewal_period_days, passing_threshold, objective, workflow_step
    ) values (
      coalesce(p_payload->>'title', 'New course'),
      coalesce(p_payload->>'description', ''),
      coalesce(
        p_payload->>'audience',
        case
          when coalesce(p_payload->>'issuer_kind', '') = 'company' or (not v_is_platform and v_company_org is not null)
            then 'customers'
          else 'growth_partners'
        end
      ),
      coalesce(p_payload->>'difficulty', 'beginner'),
      coalesce(p_payload->>'language', 'en'),
      coalesce((p_payload->>'estimated_duration_minutes')::int, 60),
      coalesce((p_payload->>'certification_required')::boolean, true),
      nullif(p_payload->>'renewal_period_days', '')::int,
      coalesce((p_payload->>'passing_threshold')::int, 75),
      coalesce(p_payload->>'objective', ''),
      'define_audience'
    ) returning * into v_course;

    if v_has_csp_cols
       and (
         coalesce(p_payload->>'issuer_kind', '') = 'company'
         or (not v_is_platform and v_company_org is not null)
       )
       and v_company_org is not null
       and public._academy_studio_caller_is_company_admin(v_company_org)
    then
      update public.academy_studio_courses
      set csp_issuer_kind = 'company',
          csp_issuer_organization_id = v_company_org,
          updated_at = now()
      where id = v_course.id
      returning * into v_course;
    elsif not v_is_platform then
      raise exception 'Not authorized';
    end if;

    perform public._ast284_log_audit(v_course.id, 'course_created', format('Course created: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'update_course' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform then
      v_course := public._academy_studio_require_company_course_admin(v_course_id);
    end if;

    update public.academy_studio_courses c set
      title = coalesce(nullif(p_payload->>'title', ''), c.title),
      description = coalesce(p_payload->>'description', c.description),
      audience = coalesce(nullif(p_payload->>'audience', ''), c.audience),
      difficulty = coalesce(nullif(p_payload->>'difficulty', ''), c.difficulty),
      language = coalesce(nullif(p_payload->>'language', ''), c.language),
      objective = coalesce(p_payload->>'objective', c.objective),
      workflow_step = coalesce(nullif(p_payload->>'workflow_step', ''), c.workflow_step),
      updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_updated', format('Course updated: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'generate_outline' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform then
      v_course := public._academy_studio_require_company_course_admin(v_course_id);
    end if;

    v_outline := jsonb_build_array(
      jsonb_build_object('order', 1, 'title', 'Introduction & objectives'),
      jsonb_build_object('order', 2, 'title', 'Core concepts'),
      jsonb_build_object('order', 3, 'title', 'Practical exercises'),
      jsonb_build_object('order', 4, 'title', 'Assessment & certification')
    );
    update public.academy_studio_courses c set
      outline = v_outline, workflow_step = 'generate_outline',
      ai_generation_notes = coalesce(c.ai_generation_notes, '{}'::jsonb) || jsonb_build_object('outline_generated_at', now()),
      updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_updated', 'AI-assisted outline generated.', jsonb_build_object('outline', v_outline));
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'generate_materials' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform then
      v_course := public._academy_studio_require_company_course_admin(v_course_id);
    end if;

    select * into v_course from public.academy_studio_courses where id = v_course_id;
    if v_course.id is null then raise exception 'Course not found'; end if;

    v_materials := jsonb_build_object(
      'video_manuscript', format('Professional training manuscript for: %s', v_course.title),
      'presentation_slides', jsonb_build_array('Slide 1: Objectives', 'Slide 2: Key concepts', 'Slide 3: Summary'),
      'knowledge_summary', v_course.description,
      'follow_up_materials', jsonb_build_array('Checklist', 'PDF guide outline')
    );

    update public.academy_studio_courses set
      ai_generation_notes = coalesce(ai_generation_notes, '{}'::jsonb) || jsonb_build_object('materials', v_materials, 'materials_generated_at', now()),
      workflow_step = 'generate_materials', updated_at = now()
    where id = v_course_id returning * into v_course;

    perform public._ast284_log_audit(v_course.id, 'course_updated', 'AI-assisted materials generated.', v_materials);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course), 'materials', v_materials);
  end if;

  if p_action = 'generate_quiz' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform then
      v_course := public._academy_studio_require_company_course_admin(v_course_id);
    end if;

    insert into public.academy_studio_questions (course_id, question_type, prompt, options, correct_answer, difficulty_score)
    values (
      v_course_id, 'multiple_choice',
      coalesce(p_payload->>'topic', 'Course topic') || ' — knowledge check',
      jsonb_build_array('Option A', 'Option B', 'Option C', 'Option D'),
      'Option A', 55
    );
    perform public._ast284_log_audit(v_course_id, 'course_updated', 'AI-assisted quiz question generated.', '{}'::jsonb);
    select * into v_course from public.academy_studio_courses where id = v_course_id;
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'publish_course' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not v_is_platform then
      v_course := public._academy_studio_require_company_course_admin(v_course_id);
    end if;

    update public.academy_studio_courses c set
      status = 'published', workflow_step = 'publish_certification', published_at = now(), updated_at = now()
    where c.id = v_course_id returning * into v_course;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_log_audit(v_course.id, 'course_published', format('Course published: %s', v_course.title), '{}'::jsonb);
    return jsonb_build_object('ok', true, 'course', public._ast284_build_course_row(v_course));
  end if;

  if p_action = 'export_fiverr_package' then
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    select * into v_course from public.academy_studio_courses where id = v_course_id;
    if v_course.id is null then raise exception 'Course not found'; end if;
    perform public._ast284_require_super_admin();

    v_export := jsonb_build_object(
      'course_objective', v_course.objective,
      'complete_script', coalesce(v_course.ai_generation_notes->'materials'->>'video_manuscript', v_course.description),
      'scene_descriptions', v_course.outline,
      'slide_references', coalesce(v_course.ai_generation_notes->'materials'->'presentation_slides', '[]'::jsonb),
      'branding_instructions', 'Aipify enterprise palette — calm, professional, People First.',
      'voice_style_guidance', 'Warm, authoritative, Norwegian-English neutral accent.',
      'certification_outcomes', jsonb_build_object('passing_threshold', v_course.passing_threshold, 'renewal_days', v_course.renewal_period_days)
    );

    perform public._ast284_log_audit(v_course.id, 'content_exported', 'Fiverr production package exported.', jsonb_build_object('export_type', 'fiverr'));
    return jsonb_build_object('ok', true, 'export', v_export);
  end if;

  if p_action = 'start_course' then
    if v_user_id is null or auth.uid() is null then raise exception 'User not found'; end if;
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    if not public._academy_studio_learner_may_access(v_course_id) then
      return jsonb_build_object('ok', false, 'error', 'course_unavailable');
    end if;
    insert into public.academy_studio_certifications (course_id, user_id, status)
    values (v_course_id, v_user_id, 'in_progress')
    on conflict (course_id, user_id) do update set status = 'in_progress', updated_at = now();
    perform public._ast284_log_audit(v_course_id, 'assessment_completed', 'Learner started course.', jsonb_build_object('user_id', v_user_id));
    return jsonb_build_object('ok', true);
  end if;

  if p_action = 'complete_assessment' then
    if v_user_id is null or auth.uid() is null then raise exception 'User not found'; end if;
    v_course_id := nullif(p_payload->>'course_id', '')::uuid;
    select * into v_course from public.academy_studio_courses where id = v_course_id;
    if v_course.id is null then
      return jsonb_build_object('ok', false, 'error', 'course_unavailable');
    end if;
    if not public._academy_studio_learner_may_access(v_course_id) then
      return jsonb_build_object('ok', false, 'error', 'course_unavailable');
    end if;
    if coalesce(v_course.certification_required, false) then
      return jsonb_build_object('ok', false, 'error', 'assessment_required');
    end if;

    update public.academy_studio_certifications set
      status = case when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then 'certified' else 'in_progress' end,
      score = coalesce((p_payload->>'score')::numeric, 0),
      certified_at = case when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then now() else null end,
      expires_at = case
        when coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold and v_course.renewal_period_days is not null
        then now() + make_interval(days => v_course.renewal_period_days)
        else null
      end,
      updated_at = now()
    where course_id = v_course_id and user_id = v_user_id;

    perform public._ast284_log_audit(v_course_id, 'assessment_completed', 'Assessment completed.', p_payload);
    if coalesce((p_payload->>'score')::numeric, 0) >= v_course.passing_threshold then
      perform public._ast284_log_audit(v_course_id, 'certification_issued', 'Certification issued.', p_payload);
    end if;
    return jsonb_build_object('ok', true);
  end if;

  raise exception 'Unknown action: %', p_action;
end;
$$;

revoke all on function public._academy_v2_caller_organization_id() from public, anon;
revoke all on function public._academy_studio_language_format_ok(text) from public, anon, authenticated;
revoke all on function public._academy_studio_language_allowed(text) from public, anon, authenticated;
revoke all on function public._academy_studio_courses_language_guard() from public, anon, authenticated;
revoke all on function public._academy_studio_require_surface_write(text) from public, anon, authenticated;
revoke all on function public._academy_studio_status_blocked(text) from public, anon, authenticated;
revoke all on function public._academy_studio_status_training(text) from public, anon, authenticated;
revoke all on function public._academy_studio_user_seller_blocked(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_caller_seller_blocked() from public, anon, authenticated;
revoke all on function public._academy_studio_user_org_role(uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_caller_org_role(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_is_org_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_caller_is_org_member(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_aipify_seller(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_company_seller(uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_audience_matches_user(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_audience_matches_caller(text, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_org_id(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_may_access(uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_learner_may_access(uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_belongs_to_tenant(uuid, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_user_matches_any_org(text, uuid) from public, anon, authenticated;
revoke all on function public._academy_studio_notification_visible(text, jsonb) from public, anon, authenticated;
revoke all on function public.list_academy_studio_categories(text) from public, anon;
revoke all on function public.upsert_academy_studio_category(text, text, text) from public, anon;
revoke all on function public.update_academy_studio_category(text, uuid, text, text, integer) from public, anon;
revoke all on function public.archive_academy_studio_category(text, uuid) from public, anon;
revoke all on function public.assign_academy_studio_course_category(uuid, uuid) from public, anon;
revoke all on function public.list_academy_learner_studio_courses() from public, anon;
revoke all on function public.enroll_academy_studio_course(uuid) from public, anon;
revoke all on function public.complete_academy_studio_course(uuid) from public, anon;
revoke all on function public.notify_academy_course_published(uuid, text, text, text) from public, anon;
revoke all on function public.unpublish_academy_studio_course(uuid) from public, anon;
revoke all on function public.archive_academy_studio_course(uuid) from public, anon;
revoke all on function public._academy_studio_safe_http_url(text) from public, anon;
revoke all on function public._academy_studio_sanitize_module_content(jsonb) from public, anon;
revoke all on function public._academy_studio_require_course_write(uuid) from public, anon;
revoke all on function public.upsert_academy_studio_module(uuid, text, uuid, text, jsonb, integer, integer) from public, anon;
revoke all on function public.delete_academy_studio_module(uuid) from public, anon;
revoke all on function public.reorder_academy_studio_modules(uuid, uuid[]) from public, anon;
revoke all on function public.record_academy_studio_lesson_progress(uuid, uuid) from public, anon;
revoke all on function public.list_academy_studio_participants(text) from public, anon;
revoke all on function public.list_academy_studio_certificates(text) from public, anon;

grant execute on function public.list_academy_studio_categories(text) to authenticated;
grant execute on function public.upsert_academy_studio_category(text, text, text) to authenticated;
grant execute on function public.update_academy_studio_category(text, uuid, text, text, integer) to authenticated;
grant execute on function public.archive_academy_studio_category(text, uuid) to authenticated;
grant execute on function public.assign_academy_studio_course_category(uuid, uuid) to authenticated;
grant execute on function public.list_academy_learner_studio_courses() to authenticated;
grant execute on function public.enroll_academy_studio_course(uuid) to authenticated;
grant execute on function public.complete_academy_studio_course(uuid) to authenticated;
grant execute on function public.notify_academy_course_published(uuid, text, text, text) to authenticated;
grant execute on function public.unpublish_academy_studio_course(uuid) to authenticated;
grant execute on function public.archive_academy_studio_course(uuid) to authenticated;
grant execute on function public.upsert_academy_studio_module(uuid, text, uuid, text, jsonb, integer, integer) to authenticated;
grant execute on function public.delete_academy_studio_module(uuid) to authenticated;
grant execute on function public.reorder_academy_studio_modules(uuid, uuid[]) to authenticated;
grant execute on function public.record_academy_studio_lesson_progress(uuid, uuid) to authenticated;
grant execute on function public.list_academy_studio_participants(text) to authenticated;
grant execute on function public.list_academy_studio_certificates(text) to authenticated;
revoke all on function public.get_academy_studio_center(text) from public, anon;
revoke all on function public.record_academy_studio_action(text, jsonb) from public, anon;
grant execute on function public.get_academy_studio_center(text) to authenticated;
grant execute on function public.record_academy_studio_action(text, jsonb) to authenticated;
revoke all on function public._academy_studio_require_company_course_admin(uuid) from public, anon, authenticated;
grant execute on function public.list_presence_notifications(integer, boolean) to authenticated;
revoke all on function public._academy_studio_caller_is_company_admin(uuid) from public, anon, authenticated;
revoke all on function public._ast284_caller_company_organization_id() from public, anon;

create or replace function public.list_presence_notifications(
  p_limit integer default 20,
  p_unread_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object('notifications', '[]'::jsonb, 'unread_count', 0);
  end if;

  return jsonb_build_object(
    'notifications', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'event_type', d.event_type,
            'level', d.level,
            'title', d.title,
            'body', d.body,
            'status', d.status,
            'channels', d.channels,
            'actions', d.actions,
            'action_href', d.action_href,
            'metadata', d.metadata,
            'created_at', d.created_at,
            'read_at', d.read_at,
            'archived_at', d.archived_at
          )
          order by d.created_at desc
        )
        from (
          select distinct on (
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
          ) n.*
          from public.presence_notifications n
          where n.tenant_id = v_tenant_id
            and n.archived_at is null
            and not public._presence_notification_is_test(n.metadata)
            and public._academy_studio_notification_visible(n.event_type, n.metadata)
            and (
              not p_unread_only
              or (
                n.status in ('pending', 'delivered')
                and n.read_at is null
              )
            )
          order by
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text),
            n.created_at desc
        ) d
        limit greatest(p_limit, 1)
      ),
      '[]'::jsonb
    ),
    'unread_count', (
      select count(*)::integer
      from public.presence_notifications n
      where n.tenant_id = v_tenant_id
        and n.archived_at is null
        and not public._presence_notification_is_test(n.metadata)
        and public._academy_studio_notification_visible(n.event_type, n.metadata)
        and n.status in ('pending', 'delivered')
        and n.read_at is null
    )
  );
end;
$$;

create or replace function public.list_presence_notification_inbox(
  p_filter text default 'all',
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_limit integer := greatest(least(coalesce(p_limit, 25), 50), 1);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_filter text := lower(coalesce(nullif(trim(p_filter), ''), 'all'));
  v_rows jsonb := '[]'::jsonb;
  v_has_more boolean := false;
begin
  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object(
      'notifications', '[]'::jsonb,
      'filter', v_filter,
      'limit', v_limit,
      'offset', v_offset,
      'has_more', false,
      'counts', jsonb_build_object('unread', 0, 'all', 0, 'archived', 0)
    );
  end if;

  with filtered as (
    select distinct on (
      coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
    )
      n.*
    from public.presence_notifications n
    where n.tenant_id = v_tenant_id
      and not public._presence_notification_is_test(n.metadata)
      and public._academy_studio_notification_visible(n.event_type, n.metadata)
      and (
        (v_filter = 'archived' and n.archived_at is not null)
        or (
          v_filter <> 'archived'
          and n.archived_at is null
          and (
            v_filter = 'all'
            or (v_filter = 'unread' and n.status in ('pending', 'delivered') and n.read_at is null)
          )
        )
      )
    order by
      coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text),
      n.created_at desc
  ),
  ordered as (
    select *
    from filtered
    order by case when v_filter = 'archived' then archived_at else created_at end desc nulls last
  ),
  page as (
    select *
    from ordered
    offset v_offset
    limit v_limit + 1
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'event_type', p.event_type,
            'level', p.level,
            'title', p.title,
            'body', p.body,
            'status', p.status,
            'channels', p.channels,
            'actions', p.actions,
            'action_href', p.action_href,
            'metadata', p.metadata,
            'created_at', p.created_at,
            'read_at', p.read_at,
            'archived_at', p.archived_at
          )
          order by case when v_filter = 'archived' then p.archived_at else p.created_at end desc nulls last
        )
        from (select * from page limit v_limit) p
      ),
      '[]'::jsonb
    ),
    (select count(*) > v_limit from page)
  into v_rows, v_has_more;

  return jsonb_build_object(
    'notifications', v_rows,
    'filter', v_filter,
    'limit', v_limit,
    'offset', v_offset,
    'has_more', v_has_more,
    'counts', jsonb_build_object(
      'unread', (
        select count(*)::integer
        from public.presence_notifications n
        where n.tenant_id = v_tenant_id
          and n.archived_at is null
          and not public._presence_notification_is_test(n.metadata)
          and public._academy_studio_notification_visible(n.event_type, n.metadata)
          and n.status in ('pending', 'delivered')
          and n.read_at is null
      ),
      'all', (
        select count(*)::integer
        from (
          select distinct coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
          from public.presence_notifications n
          where n.tenant_id = v_tenant_id
            and n.archived_at is null
            and not public._presence_notification_is_test(n.metadata)
            and public._academy_studio_notification_visible(n.event_type, n.metadata)
        ) active_rows
      ),
      'archived', (
        select count(*)::integer
        from public.presence_notifications n
        where n.tenant_id = v_tenant_id
          and n.archived_at is not null
          and not public._presence_notification_is_test(n.metadata)
          and public._academy_studio_notification_visible(n.event_type, n.metadata)
      )
    )
  );
end;
$$;

grant execute on function public.list_presence_notification_inbox(text, integer, integer) to authenticated;

do $verify$
begin
  if to_regclass('public.academy_studio_categories') is null
     or to_regclass('public.academy_studio_course_progress') is null
     or to_regprocedure('public.list_academy_learner_studio_courses()') is null
     or to_regprocedure('public.enroll_academy_studio_course(uuid)') is null
     or to_regprocedure('public.complete_academy_studio_course(uuid)') is null
     or to_regprocedure('public.notify_academy_course_published(uuid,text,text,text)') is null
     or to_regprocedure('public.unpublish_academy_studio_course(uuid)') is null
     or to_regprocedure('public.upsert_academy_studio_module(uuid,text,uuid,text,jsonb,integer,integer)') is null
     or to_regprocedure('public.record_academy_studio_lesson_progress(uuid,uuid)') is null
     or to_regprocedure('public.list_academy_studio_participants(text)') is null
     or to_regprocedure('public.list_academy_studio_certificates(text)') is null
     or to_regprocedure('public._academy_studio_learner_may_access(uuid)') is null
     or to_regprocedure('public._academy_studio_user_may_access(uuid,uuid)') is null
     or to_regprocedure('public._academy_studio_user_matches_any_org(text,uuid)') is null
     or to_regprocedure('public._academy_studio_notification_visible(text,jsonb)') is null
     or to_regprocedure('public._academy_studio_caller_is_company_admin(uuid)') is null then
    raise exception 'academy_v7_publication_objects_missing' using errcode = 'P0001';
  end if;
  if position('applied' in pg_get_functiondef('public._academy_studio_status_training(text)'::regprocedure)) > 0
     or position('certification_required' in pg_get_functiondef('public._academy_studio_status_training(text)'::regprocedure)) > 0 then
    raise exception 'academy_v7_seller_training_allows_pending' using errcode = 'P0001';
  end if;
  if position('u.company_id' in pg_get_functiondef('public._academy_studio_user_is_org_member(uuid,uuid)'::regprocedure)) > 0
     or position('u.company_id' in pg_get_functiondef('public._academy_studio_user_org_role(uuid,uuid)'::regprocedure)) > 0
     or position('u.company_id' in pg_get_functiondef('public._academy_studio_user_org_id(uuid)'::regprocedure)) > 0
     or position('u.company_id' in pg_get_functiondef('public._ast284_caller_company_organization_id()'::regprocedure)) > 0 then
    raise exception 'academy_v7_membership_fallback_present' using errcode = 'P0001';
  end if;
  if position('_academy_studio_caller_is_company_admin' in pg_get_functiondef('public._academy_studio_require_course_write(uuid)'::regprocedure)) = 0
     or position('_academy_studio_caller_is_company_admin' in pg_get_functiondef('public.unpublish_academy_studio_course(uuid)'::regprocedure)) = 0 then
    raise exception 'academy_v7_company_write_not_issuer_scoped' using errcode = 'P0001';
  end if;
  if position('recipient_scope' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
     or position('_academy_studio_notification_visible' in pg_get_functiondef('public.list_presence_notifications(integer,boolean)'::regprocedure)) = 0
     or position('_academy_studio_notification_visible' in pg_get_functiondef('public.list_presence_notification_inbox(text,integer,integer)'::regprocedure)) = 0 then
    raise exception 'academy_v7_notification_scope_incomplete' using errcode = 'P0001';
  end if;
  if position('_ast284_require_studio_write' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
     or position('_academy_studio_require_course_write' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
     or position('v_issuer' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
     or position('_academy_studio_user_may_access' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) = 0
     or position('coalesce(p_issuer_kind' in pg_get_functiondef('public.notify_academy_course_published(uuid,text,text,text)'::regprocedure)) > 0 then
    raise exception 'academy_v7_notify_authorization_incomplete' using errcode = 'P0001';
  end if;
  if position('_academy_studio_user_aipify_seller' in pg_get_functiondef('public._academy_studio_audience_matches_user(text,uuid,uuid)'::regprocedure)) = 0
     or position('company_sellers' in pg_get_functiondef('public._academy_studio_audience_matches_user(text,uuid,uuid)'::regprocedure)) = 0 then
    raise exception 'academy_v7_audience_program_incomplete' using errcode = 'P0001';
  end if;
  if position('_academy_studio_learner_may_access' in pg_get_functiondef('public.enroll_academy_studio_course(uuid)'::regprocedure)) = 0
     or position('_academy_studio_learner_may_access' in pg_get_functiondef('public.complete_academy_studio_course(uuid)'::regprocedure)) = 0
     or position('_academy_studio_learner_may_access' in pg_get_functiondef('public.record_academy_studio_lesson_progress(uuid,uuid)'::regprocedure)) = 0
     or position('_academy_studio_learner_may_access' in pg_get_functiondef('public.list_academy_learner_studio_courses()'::regprocedure)) = 0 then
    raise exception 'academy_v7_learner_access_incomplete' using errcode = 'P0001';
  end if;
  if position('for update' in lower(pg_get_functiondef('public.reorder_academy_studio_modules(uuid,uuid[])'::regprocedure))) = 0
     or position('module_reorder_incomplete' in pg_get_functiondef('public.reorder_academy_studio_modules(uuid,uuid[])'::regprocedure)) = 0 then
    raise exception 'academy_v7_reorder_not_atomic' using errcode = 'P0001';
  end if;

  if to_regprocedure('public._academy_studio_require_company_course_admin(uuid)') is null
     or position('_academy_studio_learner_may_access' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) = 0
     or position('assessment_required' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) = 0
     or position('_academy_studio_caller_is_company_admin' in pg_get_functiondef('public.record_academy_studio_action(text,jsonb)'::regprocedure)) = 0
     or position('_academy_studio_user_may_access' in pg_get_functiondef('public.get_academy_studio_center(text)'::regprocedure)) = 0
     or position('_academy_studio_user_aipify_seller' in pg_get_functiondef('public.get_academy_studio_center(text)'::regprocedure)) = 0 then
    raise exception 'academy_v7_studio_action_or_center_incomplete' using errcode = 'P0001';
  end if;
end
$verify$;
