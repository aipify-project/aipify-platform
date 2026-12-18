-- CANDIDATE ONLY — not applied without owner YES naming this pack.
-- Purpose: Platform Academy Studio + APP company publish write into csp_academy_courses
-- so eligible seller catalog updates without frontend registration / redeploy.
-- Does NOT create list_seller_authorized_companies (Agent 1 ownership).
-- Preserve: existing csp_academy_courses, attempts, certifications, exam sessions.

alter table public.academy_studio_courses
  add column if not exists csp_course_id uuid,
  add column if not exists csp_course_key text,
  add column if not exists csp_product_key text,
  add column if not exists csp_issuer_kind text
    check (csp_issuer_kind is null or csp_issuer_kind in ('platform', 'company')),
  add column if not exists csp_issuer_organization_id uuid;

comment on column public.academy_studio_courses.csp_course_id is
  'Linked seller-catalog course (csp_academy_courses.id) after sync publish.';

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
  v_locale text := lower(btrim(coalesce(nullif(p_locale, ''), 'en')));
  v_org public.organizations%rowtype;
  v_row public.csp_academy_courses%rowtype;
  v_platform_name text := 'Aipify Group AS';
  v_title_blocks jsonb;
  v_summary_blocks jsonb;
  v_pass integer;
  v_is_platform boolean := false;
  v_is_org_admin boolean := false;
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

  -- Authorization: platform publish requires platform admin; company requires org admin/owner.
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

    -- organization_users.user_id = public.users.id; organizations may equal customers.id.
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

  if nullif(btrim(coalesce(p_product_key, v_studio.csp_product_key, '')), '') is not null then
    select id into v_product_id
    from public.csp_sales_products
    where product_key = btrim(coalesce(p_product_key, v_studio.csp_product_key))
    limit 1;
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

  update public.academy_studio_courses set
    status = case when coalesce(p_published, true) then 'published' else status end,
    published_at = case when coalesce(p_published, true) then coalesce(published_at, now()) else published_at end,
    workflow_step = case when coalesce(p_published, true) then 'publish_certification' else workflow_step end,
    csp_course_id = v_row.id,
    csp_course_key = v_row.course_key,
    csp_product_key = coalesce(nullif(btrim(coalesce(p_product_key, '')), ''), csp_product_key),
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
      'published', v_row.published
    )
  );

  return jsonb_build_object(
    'ok', true,
    'csp_course_id', v_row.id,
    'course_key', v_row.course_key,
    'published', v_row.published,
    'issuer_kind', v_row.issuer_kind,
    'issuer_organization_id', v_row.issuer_organization_id,
    'audience', v_row.audience
  );
end;
$$;

create or replace function public.csp_unpublish_seller_catalog_course(
  p_course_key text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.csp_academy_courses%rowtype;
  v_is_platform boolean := false;
  v_is_org_admin boolean := false;
  v_platform_name text := 'Aipify Group AS';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if length(btrim(coalesce(p_course_key, ''))) < 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid_course_key');
  end if;

  select * into v_row from public.csp_academy_courses where course_key = btrim(p_course_key);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'course_not_found');
  end if;

  begin
    if public.is_platform_admin() then v_is_platform := true; end if;
  exception when others then
    v_is_platform := false;
  end;

  if v_row.issuer_kind = 'platform' then
    if not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_platform');
    end if;
  else
    select exists (
      select 1
      from public.users u
      join public.organization_users ou on ou.user_id = u.id
      where u.auth_user_id = v_uid
        and ou.organization_id = v_row.issuer_organization_id
        and ou.status = 'active'
        and lower(ou.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) or exists (
      select 1
      from public.users u
      join public.customers c on c.company_id = u.company_id
      where u.auth_user_id = v_uid
        and c.id = v_row.issuer_organization_id
        and lower(u.role) in ('owner', 'admin', 'organization_owner', 'organization_admin')
    ) into v_is_org_admin;
    if not v_is_org_admin and not v_is_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden_company');
    end if;
  end if;

  update public.csp_academy_courses set published = false where id = v_row.id;
  update public.academy_studio_courses
    set status = 'draft', updated_at = now()
  where csp_course_id = v_row.id;

  return jsonb_build_object('ok', true, 'course_key', v_row.course_key, 'published', false);
end;
$$;

revoke all on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  from public, anon;
revoke all on function public.csp_unpublish_seller_catalog_course(text) from public, anon;
grant execute on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean)
  to authenticated;
grant execute on function public.csp_unpublish_seller_catalog_course(text) to authenticated;

comment on function public.csp_sync_academy_studio_to_seller_catalog(uuid, text, text, text, uuid, text, text, boolean) is
  'Publish/sync Academy Studio course into csp_academy_courses for seller eligible catalog. Platform or company issuer.';
comment on function public.csp_unpublish_seller_catalog_course(text) is
  'Unpublish seller-catalog course (draft for new enrollments). Preserves attempts/certifications.';
