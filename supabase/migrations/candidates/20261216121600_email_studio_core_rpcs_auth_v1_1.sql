-- EMAIL STUDIO V1.1 — Core RPCs with tenant / role / program authorization
-- Requires table from 20261216121500_email_studio_tenant_template_versions_rls_v1_1.sql
-- Supersedes prior V1 RPC hash (get/list only without write-role gate).
-- Transport / send / publish activation NOT authorized here.

begin;

create or replace function public._email_studio_require_org_context()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  v_org := public._presence_tenant_for_auth();
  if v_org is null then
    raise exception 'organization_context_required';
  end if;

  return v_org;
end;
$$;

revoke all on function public._email_studio_require_org_context() from public, anon;
grant execute on function public._email_studio_require_org_context() to authenticated, service_role;

create or replace function public._email_studio_require_write_role()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Owner/admin (canonical APP) or platform super_admin via existing helper.
  if to_regprocedure('public._app_has_canonical_admin_capability()') is not null
     and public._app_has_canonical_admin_capability() then
    return;
  end if;

  -- Fallback: platform admin may operate platform company drafts via RPC.
  if to_regprocedure('public.is_platform_admin()') is not null
     and public.is_platform_admin() then
    return;
  end if;

  raise exception 'email_studio_write_role_required';
end;
$$;

revoke all on function public._email_studio_require_write_role() from public, anon;
grant execute on function public._email_studio_require_write_role() to authenticated, service_role;

create or replace function public._email_studio_assert_program_scope(
  p_organization_id uuid,
  p_program_id uuid
)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_program_id is null then
    return;
  end if;

  -- When Sales Partner program table exists, program must belong to the org.
  if to_regclass('public.sales_partner_programs') is not null then
    if not exists (
      select 1
      from public.sales_partner_programs sp
      where sp.id = p_program_id
        and sp.organization_id = p_organization_id
    ) then
      raise exception 'email_studio_program_scope_denied';
    end if;
    return;
  end if;

  -- Unknown program registry: fail closed for non-null program_id.
  raise exception 'email_studio_program_registry_unavailable';
end;
$$;

revoke all on function public._email_studio_assert_program_scope(uuid, uuid) from public, anon;
grant execute on function public._email_studio_assert_program_scope(uuid, uuid) to authenticated, service_role;

create or replace function public.get_email_studio_working_version(
  p_template_key text,
  p_locale text,
  p_program_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_row public.email_studio_template_versions%rowtype;
begin
  begin
    v_org := public._email_studio_require_org_context();
  exception when others then
    return jsonb_build_object('ok', false, 'reason', SQLERRM);
  end;

  begin
    perform public._email_studio_assert_program_scope(v_org, p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'reason', SQLERRM);
  end;

  if p_template_key is null or length(trim(p_template_key)) = 0
     or p_locale is null or length(trim(p_locale)) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_input');
  end if;

  select * into v_row
  from public.email_studio_template_versions
  where organization_id = v_org
    and template_key = trim(p_template_key)
    and locale = trim(p_locale)
    and version_status in ('draft', 'active')
    and (
      (p_program_id is null and program_id is null)
      or program_id = p_program_id
    )
  order by case when version_status = 'draft' then 0 else 1 end
  limit 1;

  if not found then
    return jsonb_build_object('ok', true, 'found', false, 'version', null);
  end if;

  -- Defense in depth: never return another tenant's row.
  if v_row.organization_id is distinct from v_org then
    return jsonb_build_object('ok', false, 'reason', 'tenant_scope_denied');
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'version', to_jsonb(v_row)
  );
end;
$$;

revoke all on function public.get_email_studio_working_version(text, text, uuid) from public, anon;
grant execute on function public.get_email_studio_working_version(text, text, uuid) to authenticated, service_role;

create or replace function public.list_email_studio_version_history(
  p_template_key text,
  p_locale text,
  p_program_id uuid default null,
  p_limit int default 50
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  begin
    v_org := public._email_studio_require_org_context();
  exception when others then
    return jsonb_build_object('ok', false, 'reason', SQLERRM);
  end;

  begin
    perform public._email_studio_assert_program_scope(v_org, p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'reason', SQLERRM);
  end;

  if p_template_key is null or length(trim(p_template_key)) = 0
     or p_locale is null or length(trim(p_locale)) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_input');
  end if;

  return jsonb_build_object(
    'ok', true,
    'history', coalesce(
      (
        select jsonb_agg(to_jsonb(t) order by t.updated_at desc)
        from (
          select *
          from public.email_studio_template_versions
          where organization_id = v_org
            and template_key = trim(p_template_key)
            and locale = trim(p_locale)
            and (
              (p_program_id is null and program_id is null)
              or program_id = p_program_id
            )
          order by updated_at desc
          limit greatest(1, least(coalesce(p_limit, 50), 100))
        ) t
      ),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.list_email_studio_version_history(text, text, uuid, int) from public, anon;
grant execute on function public.list_email_studio_version_history(text, text, uuid, int) to authenticated, service_role;

create or replace function public.save_email_studio_draft(
  p_template_key text,
  p_locale text,
  p_subject text,
  p_body text,
  p_preheader text default '',
  p_heading text default '',
  p_cta_label text default '',
  p_signature text default '',
  p_sender_display_name text default '',
  p_sections jsonb default '[]'::jsonb,
  p_program_id uuid default null,
  p_expected_revision text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_existing public.email_studio_template_versions%rowtype;
  v_revision text := gen_random_uuid()::text;
  v_id uuid;
begin
  begin
    v_org := public._email_studio_require_org_context();
    perform public._email_studio_require_write_role();
    perform public._email_studio_assert_program_scope(v_org, p_program_id);
  exception when others then
    return jsonb_build_object('ok', false, 'reason', SQLERRM);
  end;

  if p_template_key is null or length(trim(p_template_key)) = 0
     or p_locale is null or length(trim(p_locale)) = 0
     or p_subject is null or length(trim(p_subject)) = 0
     or p_body is null or length(trim(p_body)) = 0
     or jsonb_typeof(coalesce(p_sections, '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_input');
  end if;

  select * into v_existing
  from public.email_studio_template_versions
  where organization_id = v_org
    and template_key = trim(p_template_key)
    and locale = trim(p_locale)
    and version_status = 'draft'
    and (
      (p_program_id is null and program_id is null)
      or program_id = p_program_id
    )
  limit 1;

  if found then
    if p_expected_revision is not null
       and p_expected_revision <> ''
       and v_existing.revision is distinct from p_expected_revision then
      return jsonb_build_object('ok', false, 'reason', 'conflict');
    end if;

    update public.email_studio_template_versions
    set
      subject = trim(p_subject),
      preheader = coalesce(p_preheader, ''),
      heading = coalesce(p_heading, ''),
      body = p_body,
      cta_label = coalesce(p_cta_label, ''),
      signature = coalesce(p_signature, ''),
      sender_display_name = coalesce(p_sender_display_name, ''),
      sections = coalesce(p_sections, '[]'::jsonb),
      revision = v_revision,
      updated_by = auth.uid(),
      updated_at = now()
    where id = v_existing.id
      and organization_id = v_org
    returning id into v_id;
  else
    insert into public.email_studio_template_versions (
      organization_id,
      program_id,
      template_key,
      locale,
      version_status,
      subject,
      preheader,
      heading,
      body,
      cta_label,
      signature,
      sender_display_name,
      sections,
      based_on_original_key,
      revision,
      created_by,
      updated_by
    ) values (
      v_org,
      p_program_id,
      trim(p_template_key),
      trim(p_locale),
      'draft',
      trim(p_subject),
      coalesce(p_preheader, ''),
      coalesce(p_heading, ''),
      p_body,
      coalesce(p_cta_label, ''),
      coalesce(p_signature, ''),
      coalesce(p_sender_display_name, ''),
      coalesce(p_sections, '[]'::jsonb),
      trim(p_template_key),
      v_revision,
      auth.uid(),
      auth.uid()
    )
    returning id into v_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'revision', v_revision,
    'organization_id', v_org,
    'published', false
  );
end;
$$;

revoke all on function public.save_email_studio_draft(
  text, text, text, text, text, text, text, text, text, jsonb, uuid, text
) from public, anon;
grant execute on function public.save_email_studio_draft(
  text, text, text, text, text, text, text, text, text, jsonb, uuid, text
) to authenticated, service_role;

comment on function public.get_email_studio_working_version(text, text, uuid) is
  'Email Studio working draft/active. Tenant-scoped. Does not send email.';
comment on function public.list_email_studio_version_history(text, text, uuid, int) is
  'Email Studio version history. Tenant-scoped. Does not send email.';
comment on function public.save_email_studio_draft(
  text, text, text, text, text, text, text, text, text, jsonb, uuid, text
) is
  'Email Studio draft save. Requires owner/admin or platform admin. published always false. Does not send.';

commit;
