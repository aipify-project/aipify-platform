-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_V7_ACADEMY_STUDIO_PRODUCT_LANGUAGE_DESIGN_KOMPIS_COMPLETE_ADDENDUM_V1
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Authenticated readers can list published, customer-active Global Language Center
--          locales without platform-admin Language Center bundle access.
-- Does NOT: activate German or any other language, write language rows, send mail,
--           enable paid translation, or expose translation units / audit history.
-- Ordinary code already falls back to a server-only catalog read when this RPC is absent.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public.list_customer_active_language_definitions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if to_regclass('public.platform_language_definitions') is null then
    return jsonb_build_object('languages', '[]'::jsonb, 'source', 'global_language_center');
  end if;

  return jsonb_build_object(
    'source', 'global_language_center',
    'languages', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'locale_id', d.locale_id,
          'bcp47', d.bcp47,
          'display_name', d.display_name,
          'native_name', d.native_name,
          'direction', d.direction,
          'fallback_locale_id', d.fallback_locale_id,
          'status', d.status,
          'customer_active', d.customer_active,
          'public_enabled', d.public_enabled,
          'flag_src', d.flag_src,
          'flag_emoji', d.flag_emoji,
          'sort_order', d.sort_order
        )
        order by d.sort_order, d.locale_id
      )
      from public.platform_language_definitions d
      where d.status = 'published'
        and d.customer_active = true
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.list_customer_active_language_definitions() from public, anon;
grant execute on function public.list_customer_active_language_definitions() to authenticated;
