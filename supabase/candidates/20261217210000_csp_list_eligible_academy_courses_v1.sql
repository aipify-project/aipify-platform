-- CANDIDATE ONLY — not applied without owner YES naming the consolidated V4 YES pack.
-- Purpose: additive course catalog metadata + partner-scoped list RPC so Platform and APP
-- company publish flows populate authorized sellers' Academy without frontend registration.
-- Same SQL for Staging then Production (separate YES tokens).
-- Preserve: existing courses, questions, attempts, certifications.
-- Agent 1 may extend authorization join when list_seller_authorized_companies lands;
-- company courses fail closed (hidden) until issuer_organization_id is authorized.

alter table public.csp_academy_courses
  add column if not exists issuer_kind text not null default 'platform'
    check (issuer_kind in ('platform', 'company')),
  add column if not exists issuer_organization_id uuid,
  add column if not exists title_blocks jsonb,
  add column if not exists summary_blocks jsonb,
  add column if not exists artwork_url text,
  add column if not exists chapter_count integer not null default 0,
  add column if not exists exam_question_count integer not null default 0,
  add column if not exists audience text not null default 'aipify_sellers'
    check (audience in ('aipify_sellers', 'company_sellers', 'both'));

-- Optional FK when organizations table exists (no-op if already constrained).
do $$
begin
  if to_regclass('public.organizations') is not null
     and not exists (
       select 1 from pg_constraint
       where conname = 'csp_academy_courses_issuer_organization_id_fkey'
     ) then
    alter table public.csp_academy_courses
      add constraint csp_academy_courses_issuer_organization_id_fkey
      foreign key (issuer_organization_id) references public.organizations (id)
      on delete restrict;
  end if;
end $$;

comment on column public.csp_academy_courses.issuer_kind is
  'platform = Aipify Group AS issuer; company = merchant organizations row.';
comment on column public.csp_academy_courses.issuer_organization_id is
  'Required when issuer_kind=company. Never use Aipify platform org for company issuers.';

-- Seed issuer_kind=platform on existing published Aipify tracks (idempotent).
update public.csp_academy_courses
set issuer_kind = 'platform',
    audience = case when audience is null or audience = '' then 'aipify_sellers' else audience end
where issuer_kind = 'platform' or issuer_kind is null;

create or replace function public._csp_academy_pick_locale(p_blocks jsonb, p_locale text)
returns text
language sql
stable
as $$
  select coalesce(
    nullif(btrim(p_blocks ->> p_locale), ''),
    nullif(btrim(p_blocks ->> 'en'), ''),
    nullif(btrim(p_blocks ->> 'no'), ''),
    ''
  );
$$;

create or replace function public._csp_partner_authorized_for_org(p_partner_id uuid, p_org_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_payload jsonb;
  v_ok boolean := false;
begin
  if p_partner_id is null or p_org_id is null then
    return false;
  end if;

  -- Prefer Agent 1 authorized-companies RPC when present (no parallel auth model).
  if to_regprocedure('public.list_seller_authorized_companies()') is not null then
    begin
      execute 'select public.list_seller_authorized_companies()' into v_payload;
      if coalesce((v_payload ->> 'ok')::boolean, false) = true
         and jsonb_typeof(v_payload -> 'companies') = 'array' then
        select exists (
          select 1
          from jsonb_array_elements(v_payload -> 'companies') c
          where (c ->> 'company_id')::uuid = p_org_id
             or (c ->> 'organization_id')::uuid = p_org_id
        ) into v_ok;
        return v_ok;
      end if;
    exception when others then
      return false;
    end;
  end if;

  -- Fail closed for company courses until Agent 1 authorization is available.
  return false;
end;
$$;

create or replace function public.csp_list_eligible_academy_courses(p_locale text default 'en')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_courses jsonb := '[]'::jsonb;
  -- Platform issuer identity (Aipify Group AS) — matches APP COMPANY_CONFIG; not used for company courses.
  v_platform_name text := 'Aipify Group AS';
  v_platform_org text := '937978960';
  v_platform_country text := 'Norway';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'courses', '[]'::jsonb);
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'partner_not_found', 'courses', '[]'::jsonb);
  end if;
  if v_partner.status not in ('approved', 'active', 'certified', 'in_academy') then
    return jsonb_build_object('ok', false, 'error', 'partner_not_eligible', 'courses', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.course_key), '[]'::jsonb)
  into v_courses
  from (
    select
      c.course_key,
      coalesce(p.product_key, c.course_key) as product_key,
      coalesce(
        nullif(public._csp_academy_pick_locale(c.title_blocks, v_locale), ''),
        coalesce(p.product_key, c.course_key)
      ) as title,
      public._csp_academy_pick_locale(c.summary_blocks, v_locale) as summary,
      c.title_blocks,
      c.summary_blocks,
      c.chapter_count,
      c.exam_question_count,
      greatest(1, ceil(c.pass_score::numeric * greatest(c.exam_question_count, 1) / 100.0)::int) as pass_correct,
      c.artwork_url,
      (exists (select 1 from public.csp_academy_questions q where q.course_id = c.id)
        or c.issuer_kind = 'platform') as content_available,
      jsonb_build_object(
        'kind', c.issuer_kind,
        'legal_name', case
          when c.issuer_kind = 'platform' then v_platform_name
          else coalesce(o.name, '')
        end,
        'organization_number', case
          when c.issuer_kind = 'platform' then v_platform_org
          else null
        end,
        'country', case
          when c.issuer_kind = 'platform' then v_platform_country
          else null
        end,
        'logo_url', case
          when c.issuer_kind = 'platform' then null
          else o.branding_logo_url
        end
      ) as issuer
    from public.csp_academy_courses c
    left join public.csp_sales_products p on p.id = c.product_id
    left join public.organizations o on o.id = c.issuer_organization_id
    where c.published = true
      and (
        (c.issuer_kind = 'platform' and c.audience in ('aipify_sellers', 'both'))
        or (
          c.issuer_kind = 'company'
          and c.audience in ('company_sellers', 'both')
          and c.issuer_organization_id is not null
          and coalesce(o.name, '') <> ''
          and coalesce(o.name, '') <> v_platform_name
          and public._csp_partner_authorized_for_org(v_partner.id, c.issuer_organization_id)
        )
      )
  ) x
  where length(btrim(x.issuer ->> 'legal_name')) > 0;

  return jsonb_build_object(
    'ok', true,
    'ready', true,
    'locale', v_locale,
    'courses', coalesce(v_courses, '[]'::jsonb)
  );
end;
$$;

revoke all on function public._csp_academy_pick_locale(jsonb, text) from public, anon, authenticated;
revoke all on function public._csp_partner_authorized_for_org(uuid, uuid) from public, anon, authenticated;
revoke all on function public.csp_list_eligible_academy_courses(text) from public, anon;

grant execute on function public.csp_list_eligible_academy_courses(text) to authenticated;

comment on function public.csp_list_eligible_academy_courses(text) is
  'Published Academy courses eligible for the authenticated CSP partner. Drafts hidden. Company issuer never returns Aipify Group AS.';
