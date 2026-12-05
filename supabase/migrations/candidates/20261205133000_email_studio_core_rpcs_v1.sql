-- EMAIL STUDIO V1 — Core RPCs over email_studio_template_versions
-- Requires table from 20261205120000_email_studio_tenant_template_versions_v1.sql
-- Uses _presence_tenant_for_auth() for tenant scope.
-- APP currently persists via authorized service-role module; these RPCs are the Core-owned path.
-- Production SQL = separate owner YES. Transport / send NOT authorized here.

begin;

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
  v_org uuid := public._presence_tenant_for_auth();
  v_row public.email_studio_template_versions%rowtype;
begin
  if v_org is null then
    return jsonb_build_object('ok', false, 'reason', 'organization_context_required');
  end if;

  select * into v_row
  from public.email_studio_template_versions
  where organization_id = v_org
    and template_key = p_template_key
    and locale = p_locale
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
  v_org uuid := public._presence_tenant_for_auth();
begin
  if v_org is null then
    return jsonb_build_object('ok', false, 'reason', 'organization_context_required');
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
            and template_key = p_template_key
            and locale = p_locale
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

comment on function public.get_email_studio_working_version(text, text, uuid) is
  'Email Studio working draft/active version. Does not send email.';
comment on function public.list_email_studio_version_history(text, text, uuid, int) is
  'Email Studio version history. Does not send email.';

commit;
