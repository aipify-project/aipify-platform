-- AIPIFY_AGENT_3_SUPPORT_V9_RESIDUAL_E2E_AND_TEMPLATE_CLOSURE_V10
-- PREPARED ONLY — DO NOT APPLY without exact owner YES naming this file + SHA256 + env.
-- HOLD V9 applied Staging: SHA256 651104320d2dd096ed0ca297213f591db63b04937360ba719c679e9bdd2583cf
-- Staging auedugihkduoaikfusqe first. Production qbcqoixhrvhnuwphefvw forbidden.
-- No email. No Stripe. No auth/MFA. No C28E10B3. No template row rewrites.
--
-- Residuals after V9 apply + V10 retest:
-- 1) _psv5_support_locale_for_user reads users.preferred_locale, which Staging users does not have
-- 2) platform_support_send_public_reply calls platform_support_get_active_signature(), which is missing
--    while platform_support_signatures exists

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
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'users'
      and column_name = 'preferred_locale'
  ) then
    execute 'select lower(nullif(btrim(preferred_locale), '''')) from public.users where id = $1'
      into v_raw
      using p_user_id;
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
  if to_regprocedure('public._ppsf258_require_platform_access()') is not null then
    perform public._ppsf258_require_platform_access();
  end if;

  select * into v_row
  from public.platform_support_signatures s
  where s.is_active is true
  order by s.version desc nulls last, s.created_at desc
  limit 1;

  if v_row.id is null then
    return jsonb_build_object('ok', true, 'found', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'signature', jsonb_build_object(
      'version', v_row.version,
      'display_name', v_row.display_name,
      'agent_name_default', v_row.agent_name_default,
      'agent_title_default', v_row.agent_title_default,
      'company_name', v_row.company_name,
      'website_url', v_row.website_url,
      'support_email', v_row.support_email,
      'phone', v_row.phone,
      'address_line', v_row.address_line,
      'include_logo', v_row.include_logo
    )
  );
end;
$$;

revoke all on function public.platform_support_get_active_signature() from public, anon;
grant execute on function public.platform_support_get_active_signature() to authenticated;

select 'PREPARED_ONLY_platform_support_core_security_final_closure_v10' as draft_marker;

commit;
