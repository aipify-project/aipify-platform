-- AIPIFY_AGENT_3_SUPPORT_V10_FINAL_STAGING_AND_COMMUNICATION_CLOSURE_V11
-- PREPARED ONLY — DO NOT APPLY without exact owner YES naming this file + SHA256 + env.
-- Staging auedugihkduoaikfusqe first. Production qbcqoixhrvhnuwphefvw forbidden.
-- V8 and V9 stay applied. Do not reapply them. V10 bytes are NOT applied:
-- the sealed V10 signature reader diverges from the canonical Production function
-- public.platform_support_get_active_signature(), and its locale fallback returns en
-- without reading organizations.default_language.
-- No email. No Stripe. No auth/MFA. No C28E10B3. No template row rewrites.
-- No new columns. No signature or locale backfill.
--
-- Rollback is CREATE OR REPLACE of the previous function bodies. Do not DROP tables,
-- signature versions, or template rows.

begin;

create or replace function public._psv5_support_locale_for_user(p_user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_raw text;
  v_base text;
begin
  -- Canonical chain matches lib/i18n/get-locale.ts where a database value exists:
  -- users.preferred_locale when that column exists, else organizations.default_language
  -- via users.company_id → customers.company_id → organizations.id.
  -- Ticket created_by is the auth user id; users.id and users.auth_user_id are both accepted.
  -- nb/nn → no. Unknown or missing → en. Notification copy still uses event_key
  -- support_public_reply; this function only chooses the locale argument.
  if p_user_id is null then
    return 'en';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'users'
      and column_name = 'preferred_locale'
  ) then
    execute
      'select lower(nullif(btrim(u.preferred_locale), ''''))
         from public.users u
        where u.id = $1 or u.auth_user_id = $1
        order by case when u.id = $1 then 0 else 1 end
        limit 1'
      into v_raw
      using p_user_id;
  end if;

  if v_raw is null then
    select lower(nullif(btrim(o.default_language), ''))
      into v_raw
      from public.users u
      join public.customers c on c.company_id = u.company_id
      join public.organizations o on o.id = c.id
      where u.id = p_user_id or u.auth_user_id = p_user_id
      order by case when u.id = p_user_id then 0 else 1 end
      limit 1;
  end if;

  v_raw := coalesce(v_raw, 'en');
  v_base := split_part(v_raw, '-', 1);
  if v_base in ('nb', 'nn') then
    return 'no';
  end if;
  if v_base in ('en', 'no', 'sv', 'da', 'pl', 'uk', 'es') then
    return v_base;
  end if;
  return 'en';
end;
$$;

revoke all on function public._psv5_support_locale_for_user(uuid) from public, anon, authenticated;

-- Canonical body of Production public.platform_support_get_active_signature().
-- Reads platform_support_signatures. Does not insert a signature version.
create or replace function public.platform_support_get_active_signature()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.platform_support_signatures%rowtype;
begin
  perform public._ppsf258_require_platform_access();
  select * into v_row
  from public.platform_support_signatures s
  where s.is_active = true
  order by s.version desc
  limit 1;
  if not found then
    return jsonb_build_object('ok', true, 'found', false, 'source', 'platform_support_signatures');
  end if;
  return jsonb_build_object(
    'ok', true,
    'found', true,
    'source', 'platform_support_signatures',
    'signature', jsonb_build_object(
      'id', v_row.id,
      'version', v_row.version,
      'display_name', v_row.display_name,
      'agent_name_default', v_row.agent_name_default,
      'agent_title_default', v_row.agent_title_default,
      'company_name', v_row.company_name,
      'website_url', v_row.website_url,
      'support_email', v_row.support_email,
      'phone', v_row.phone,
      'address_line', v_row.address_line,
      'logo_url', v_row.logo_url,
      'include_logo', v_row.include_logo,
      'is_active', v_row.is_active
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    if position('platform portal access denied' in lower(sqlerrm)) > 0 then
      raise;
    end if;
    raise exception 'Platform portal access denied';
end;
$$;

revoke all on function public.platform_support_get_active_signature() from public, anon;
grant execute on function public.platform_support_get_active_signature() to authenticated;

select 'PREPARED_ONLY_platform_support_core_security_final_closure_v11' as draft_marker;

commit;
