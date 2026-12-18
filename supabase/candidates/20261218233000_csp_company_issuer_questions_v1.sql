-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Purpose: Company Academy issuer identity + canonical question copy.
-- Does NOT create list_seller_authorized_companies (Agent 1 ownership).
-- Does NOT publish company products into the Aipify seller catalog (published=false).
-- Preserve: existing platform courses, questions, attempts, certifications.

create or replace function public._csp_company_issuer_identity(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org public.organizations%rowtype;
  v_legal text;
  v_org_number text;
  v_country text;
  v_logo text;
  v_platform text := 'Aipify Group AS';
begin
  if p_organization_id is null then
    return null;
  end if;

  select * into v_org from public.organizations where id = p_organization_id;

  select nullif(btrim(b.company_name), '')
    into v_legal
  from public.sales_partner_program_branding b
  where b.owner_organization_id = p_organization_id
  limit 1;

  if v_legal is null then
    select nullif(btrim(c.company_name), '')
      into v_legal
    from public.customers c
    where c.id = p_organization_id
    limit 1;
  end if;
  if v_legal is null then
    select nullif(btrim(c.company_name), '')
      into v_legal
    from public.customers c
    where c.company_id = p_organization_id
    limit 1;
  end if;

  if v_legal is null then
    select nullif(btrim(r.company_name), '')
      into v_legal
    from public.organization_registration_profiles r
    where r.organization_id = p_organization_id or r.customer_id = p_organization_id
    limit 1;
  end if;

  if v_legal is null then
    v_legal := nullif(btrim(coalesce(v_org.name, '')), '');
  end if;

  if v_legal is null or v_legal = v_platform then
    return null;
  end if;

  select nullif(btrim(c.organization_number), '')
    into v_org_number
  from public.customers c
  where c.id = p_organization_id
  limit 1;
  if v_org_number is null then
    select nullif(btrim(c.organization_number), '')
      into v_org_number
    from public.customers c
    where c.company_id = p_organization_id
    limit 1;
  end if;

  if v_org_number is null then
    select nullif(btrim(r.organization_number), '')
      into v_org_number
    from public.organization_registration_profiles r
    where r.organization_id = p_organization_id or r.customer_id = p_organization_id
    limit 1;
  end if;

  select nullif(btrim(c.country), '')
    into v_country
  from public.customers c
  where c.id = p_organization_id
  limit 1;
  if v_country is null then
    select nullif(btrim(c.country), '')
      into v_country
    from public.customers c
    where c.company_id = p_organization_id
    limit 1;
  end if;

  if v_country is null then
    select nullif(btrim(coalesce(r.organization_country, r.owner_country, '')), '')
      into v_country
    from public.organization_registration_profiles r
    where r.organization_id = p_organization_id or r.customer_id = p_organization_id
    limit 1;
  end if;

  select nullif(btrim(b.logo_path), '')
    into v_logo
  from public.sales_partner_program_branding b
  where b.owner_organization_id = p_organization_id
  limit 1;

  if v_logo is null then
    select nullif(btrim(r.logo_url), '')
      into v_logo
    from public.organization_registration_profiles r
    where r.organization_id = p_organization_id or r.customer_id = p_organization_id
    limit 1;
  end if;

  if v_logo is null then
    v_logo := nullif(btrim(coalesce(v_org.branding_logo_url, '')), '');
  end if;

  return jsonb_build_object(
    'organization_id', p_organization_id,
    'legal_name', v_legal,
    'organization_number', v_org_number,
    'country', v_country,
    'logo_url', v_logo
  );
end;
$$;

revoke all on function public._csp_company_issuer_identity(uuid) from public, anon, authenticated;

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
      case
        when c.issuer_kind = 'company' then coalesce(
          p.product_key,
          public._csp_normalize_academy_product_key('c_' || left(replace(c.id::text, '-', ''), 16))
        )
        else coalesce(p.product_key, c.course_key)
      end as product_key,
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
      c.issuer_organization_id,
      jsonb_build_object(
        'kind', c.issuer_kind,
        'legal_name', case
          when c.issuer_kind = 'platform' then v_platform_name
          else coalesce(ident.identity ->> 'legal_name', o.name, '')
        end,
        'organization_number', case
          when c.issuer_kind = 'platform' then v_platform_org
          else ident.identity ->> 'organization_number'
        end,
        'country', case
          when c.issuer_kind = 'platform' then v_platform_country
          else ident.identity ->> 'country'
        end,
        'logo_url', case
          when c.issuer_kind = 'platform' then null
          else coalesce(ident.identity ->> 'logo_url', o.branding_logo_url)
        end,
        'organization_id', c.issuer_organization_id
      ) as issuer
    from public.csp_academy_courses c
    left join public.csp_sales_products p on p.id = c.product_id
    left join public.organizations o on o.id = c.issuer_organization_id
    left join lateral (
      select public._csp_company_issuer_identity(c.issuer_organization_id) as identity
    ) ident on c.issuer_kind = 'company'
    where c.published = true
      and (
        (c.issuer_kind = 'platform' and c.audience in ('aipify_sellers', 'both'))
        or (
          c.issuer_kind = 'company'
          and c.audience in ('company_sellers', 'both')
          and c.issuer_organization_id is not null
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> ''
          and coalesce(ident.identity ->> 'legal_name', o.name, '') <> v_platform_name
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

create or replace function public._csp_normalize_academy_product_key(p_raw text)
returns text
language plpgsql
immutable
as $$
declare
  v text := lower(btrim(coalesce(p_raw, '')));
begin
  v := regexp_replace(v, '[^a-z0-9_]', '_', 'g');
  v := regexp_replace(v, '_+', '_', 'g');
  v := btrim(v, '_');
  if length(v) < 2 then
    return null;
  end if;
  if length(v) > 32 then
    v := left(v, 32);
    v := btrim(v, '_');
  end if;
  if v in ('kompis_web', 'kompis_bedrift', 'sales_partner') then
    return null;
  end if;
  return v;
end;
$$;

revoke all on function public._csp_normalize_academy_product_key(text) from public, anon, authenticated;

create or replace function public._csp_company_academy_currency(p_organization_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_currency text;
begin
  if p_organization_id is null then
    return null;
  end if;

  select mp.currency into v_currency
  from public.sales_partner_merchant_products mp
  join public.sales_partner_programs pr on pr.id = mp.program_id
  where pr.owner_tenant_id = p_organization_id
    and pr.kind = 'tenant_commercial'
    and mp.archived_at is null
    and mp.currency ~ '^[A-Z]{3}$'
  order by mp.updated_at desc nulls last
  limit 1;

  if v_currency is not null then
    return v_currency;
  end if;

  if to_regclass('public.organization_finance_settings') is not null then
    execute
      'select nullif(btrim(default_currency), '''')
         from public.organization_finance_settings
        where organization_id = $1
        limit 1'
      into v_currency
      using p_organization_id;
    if v_currency ~ '^[A-Z]{3}$' then
      return v_currency;
    end if;
  end if;

  return null;
end;
$$;

revoke all on function public._csp_company_academy_currency(uuid) from public, anon, authenticated;

create or replace function public._csp_copy_studio_questions_to_core(
  p_studio_course_id uuid,
  p_csp_course_id uuid,
  p_locale text
)
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_count integer := 0;
  r record;
  v_options jsonb;
  v_correct text;
  v_idx integer;
  v_letter text;
  v_opt text;
begin
  delete from public.csp_academy_questions where course_id = p_csp_course_id;

  for r in
    select q.prompt, q.options, q.correct_answer,
           row_number() over (order by q.id) as position
    from public.academy_studio_questions q
    where q.course_id = p_studio_course_id
  loop
    v_options := '{}'::jsonb;
    v_correct := null;
    v_idx := 0;
    if jsonb_typeof(r.options) = 'array' then
      for v_opt in
        select case
          when jsonb_typeof(opt) = 'string' then opt #>> '{}'
          when jsonb_typeof(opt) = 'object' then coalesce(opt ->> 'text', opt ->> 'label', opt ->> 'option', '')
          else ''
        end
        from jsonb_array_elements(r.options) as opt
      loop
        if length(btrim(coalesce(v_opt, ''))) = 0 then
          continue;
        end if;
        v_idx := v_idx + 1;
        if v_idx > 4 then
          exit;
        end if;
        v_letter := chr(96 + v_idx);
        v_options := v_options || jsonb_build_object(v_letter, v_opt);
        if lower(btrim(coalesce(r.correct_answer, ''))) = lower(btrim(v_opt))
           or lower(btrim(coalesce(r.correct_answer, ''))) = v_letter then
          v_correct := v_letter;
        end if;
      end loop;
    end if;

    if v_correct is null or v_idx < 2 or length(btrim(coalesce(r.prompt, ''))) = 0 then
      continue;
    end if;

    insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
    values (
      p_csp_course_id,
      r.position,
      jsonb_build_object(
        'locales', jsonb_build_object(
          v_locale, jsonb_build_object('prompt', r.prompt, 'options', v_options),
          'en', jsonb_build_object('prompt', r.prompt, 'options', v_options)
        )
      ),
      to_jsonb(v_correct)
    );
    v_count := v_count + 1;
  end loop;

  update public.csp_academy_courses
    set exam_question_count = v_count
  where id = p_csp_course_id;

  return v_count;
end;
$$;

revoke all on function public._csp_copy_studio_questions_to_core(uuid, uuid, text)
  from public, anon, authenticated;

-- Recreate sync with company product mapping + canonical question copy.
-- Body preserved from 20261218013000 except the additive company mapping/copy block.
create or replace function public.csp_sync_academy_studio_to_seller_catalog(
  p_studio_course_id uuid,
  p_course_key text default null,
  p_product_key text default null,
  p_issuer_kind text default 'platform',
  p_issuer_organization_id uuid default null,
  p_audience text default null,
  p_locale text default 'en',
  p_published boolean default true
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_studio public.academy_studio_courses%rowtype;
  v_issuer text := lower(btrim(coalesce(p_issuer_kind, 'platform')));
  v_audience text;
  v_course_key text;
  v_product_id uuid;
  v_product_key text;
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_org public.organizations%rowtype;
  v_row public.csp_academy_courses%rowtype;
  v_platform_name text := 'Aipify Group AS';
  v_title_blocks jsonb;
  v_summary_blocks jsonb;
  v_pass integer;
  v_is_platform boolean := false;
  v_is_org_admin boolean := false;
  v_currency text;
  v_copied integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_studio_course_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_studio_course');
  end if;
  if v_issuer not in ('platform', 'company') then
    return jsonb_build_object('ok', false, 'error', 'invalid_issuer_kind');
  end if;

  select * into v_studio from public.academy_studio_courses where id = p_studio_course_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'studio_course_not_found');
  end if;

  begin
    if public.is_platform_admin() then
      v_is_platform := true;
    end if;
  exception when others then
    v_is_platform := false;
  end;

  if v_issuer = 'platform' then
    if not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_platform');
    end if;
    v_audience := coalesce(nullif(btrim(p_audience), ''), 'aipify_sellers');
    if v_audience not in ('aipify_sellers', 'both') then
      return jsonb_build_object('ok', false, 'error', 'invalid_audience');
    end if;
  else
    if p_issuer_organization_id is null then
      return jsonb_build_object('ok', false, 'error', 'issuer_organization_required');
    end if;
    select * into v_org from public.organizations where id = p_issuer_organization_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'organization_not_found');
    end if;
    if coalesce(v_org.name, '') = '' or v_org.name = v_platform_name then
      return jsonb_build_object('ok', false, 'error', 'invalid_company_issuer');
    end if;

    select exists (
      select 1
      from public.users u
      join public.organization_users ou on ou.user_id = u.id
      where u.auth_user_id = v_uid
        and ou.organization_id = p_issuer_organization_id
        and ou.status = 'active'
        and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) or exists (
      select 1
      from public.users u
      join public.customers c on c.company_id = u.company_id
      where u.auth_user_id = v_uid
        and c.id = p_issuer_organization_id
        and lower(u.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) into v_is_org_admin;

    if not v_is_org_admin and not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_company');
    end if;

    v_audience := coalesce(nullif(btrim(p_audience), ''), 'company_sellers');
    if v_audience not in ('company_sellers', 'both') then
      return jsonb_build_object('ok', false, 'error', 'invalid_audience');
    end if;
  end if;

  v_course_key := nullif(btrim(coalesce(p_course_key, v_studio.csp_course_key, '')), '');
  if v_course_key is null then
    v_course_key := 'studio_' || replace(p_studio_course_id::text, '-', '');
  end if;
  if length(v_course_key) < 3 or length(v_course_key) > 120 then
    return jsonb_build_object('ok', false, 'error', 'invalid_course_key');
  end if;

  v_product_key := nullif(btrim(coalesce(p_product_key, v_studio.csp_product_key, '')), '');
  if v_issuer = 'platform' and v_product_key is not null then
    select id into v_product_id
    from public.csp_sales_products
    where product_key = v_product_key
    limit 1;
  end if;

  if v_issuer = 'company' then
    -- Never bind a company course to an Aipify platform product key.
    v_product_key := public._csp_normalize_academy_product_key(
      coalesce(v_product_key, 'c_' || left(replace(p_studio_course_id::text, '-', ''), 16))
    );
    v_product_id := null;
    if v_product_key is not null then
      v_currency := public._csp_company_academy_currency(p_issuer_organization_id);
      if v_currency is not null then
        insert into public.csp_sales_products (
          product_key, fixed_commission_amount, currency, published
        ) values (
          v_product_key, 0, v_currency, false
        )
        on conflict (product_key) do update
          set published = false
          where public.csp_sales_products.published = false
        returning id into v_product_id;
        if v_product_id is null then
          select id into v_product_id
          from public.csp_sales_products
          where product_key = v_product_key
            and published = false
          limit 1;
        end if;
      end if;
    end if;
  end if;

  v_pass := greatest(1, least(100, coalesce(v_studio.passing_threshold, 80)));
  v_title_blocks := jsonb_build_object(v_locale, v_studio.title, 'en', v_studio.title);
  v_summary_blocks := jsonb_build_object(
    v_locale, coalesce(nullif(btrim(v_studio.description), ''), v_studio.objective, ''),
    'en', coalesce(nullif(btrim(v_studio.description), ''), v_studio.objective, '')
  );

  insert into public.csp_academy_courses as c (
    product_id, course_key, published, pass_score,
    issuer_kind, issuer_organization_id, audience,
    title_blocks, summary_blocks, chapter_count, exam_question_count
  ) values (
    v_product_id, v_course_key, coalesce(p_published, true), v_pass,
    v_issuer,
    case when v_issuer = 'company' then p_issuer_organization_id else null end,
    v_audience,
    v_title_blocks, v_summary_blocks,
    coalesce((select count(*)::int from public.academy_studio_modules m where m.course_id = v_studio.id), 0),
    coalesce((select count(*)::int from public.academy_studio_questions q where q.course_id = v_studio.id), 0)
  )
  on conflict (course_key) do update set
    product_id = excluded.product_id,
    published = excluded.published,
    pass_score = excluded.pass_score,
    issuer_kind = excluded.issuer_kind,
    issuer_organization_id = excluded.issuer_organization_id,
    audience = excluded.audience,
    title_blocks = excluded.title_blocks,
    summary_blocks = excluded.summary_blocks,
    chapter_count = excluded.chapter_count,
    exam_question_count = excluded.exam_question_count
  returning * into v_row;

  if v_issuer = 'company' then
    v_copied := public._csp_copy_studio_questions_to_core(v_studio.id, v_row.id, v_locale);
  end if;

  update public.academy_studio_courses set
    status = case when coalesce(p_published, true) then 'published' else status end,
    published_at = case when coalesce(p_published, true) then coalesce(published_at, now()) else published_at end,
    workflow_step = case when coalesce(p_published, true) then 'publish_certification' else workflow_step end,
    csp_course_id = v_row.id,
    csp_course_key = v_row.course_key,
    csp_product_key = coalesce(v_product_key, csp_product_key),
    csp_issuer_kind = v_issuer,
    csp_issuer_organization_id = case when v_issuer = 'company' then p_issuer_organization_id else null end,
    updated_at = now()
  where id = v_studio.id;

  perform public._ast284_log_audit(
    v_studio.id,
    case when coalesce(p_published, true) then 'course_published' else 'course_synced' end,
    format('Seller catalog sync: %s (%s)', v_row.course_key, v_issuer),
    jsonb_build_object(
      'csp_course_id', v_row.id,
      'course_key', v_row.course_key,
      'issuer_kind', v_issuer,
      'published', v_row.published,
      'questions_copied', v_copied
    )
  );

  return jsonb_build_object(
    'ok', true,
    'csp_course_id', v_row.id,
    'course_key', v_row.course_key,
    'product_key', v_product_key,
    'published', v_row.published,
    'issuer_kind', v_row.issuer_kind,
    'issuer_organization_id', v_row.issuer_organization_id,
    'audience', v_row.audience,
    'questions_copied', v_copied,
    'product_mapped', v_row.product_id is not null
  );
end;
$$;

revoke all on function public.csp_list_eligible_academy_courses(text) from public, anon;
grant execute on function public.csp_list_eligible_academy_courses(text) to authenticated;

revoke all on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  from public, anon;
grant execute on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  to authenticated;

comment on function public.csp_list_eligible_academy_courses(text) is
  'Eligible Academy catalog. Company issuer identity comes from authorized Core organization; never Aipify Group AS.';
comment on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean) is
  'Sync Studio course into seller catalog. Company publish copies Studio questions into csp_academy_questions and maps an unpublished product row.';
