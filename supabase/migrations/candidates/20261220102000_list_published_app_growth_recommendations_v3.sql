
create or replace function public._core_customer_relation_denied(p_status text)
returns boolean
language sql
immutable
parallel safe
as $$
  select lower(coalesce(nullif(btrim(p_status), ''), 'active'))
    in ('suspended', 'cancelled', 'canceled', 'archived', 'purged', 'deleted', 'removed');
$$;

revoke all on function public._core_customer_relation_denied(text) from public, anon, authenticated;

-- APP read of published Platform growth recommendations. V3.
-- PREPARED ONLY — do not apply without a new exact owner YES.
-- Reuses Agent 2 customer-relation deny statuses and canonical account authorization.
-- Archived and otherwise ineligible customers do not receive customer-only cards.
-- Read-only. No announcement rows are created. No email. No PII.

create or replace function public.list_published_app_growth_recommendations(
  p_locale text default null,
  p_country text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locale text := lower(nullif(trim(coalesce(p_locale, '')), ''));
  v_country text := upper(nullif(trim(coalesce(p_country, '')), ''));
  v_auth uuid := auth.uid();
  v_email text;
  v_is_seller boolean := false;
  v_is_customer boolean := false;
  v_is_trial boolean := false;
begin
  if v_auth is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select lower(trim(u.email))
    into v_email
  from auth.users u
  where u.id = v_auth;

  if to_regclass('public.growth_partner_app_profiles') is not null then
    v_is_seller := exists (
      select 1
      from public.growth_partner_app_profiles p
      where p.auth_user_id = v_auth
         or (v_email is not null and lower(coalesce(p.email, '')) = v_email)
    );
  end if;

  if not v_is_seller and to_regclass('public.sales_partner_program_memberships') is not null then
    v_is_seller := exists (
      select 1
      from public.sales_partner_program_memberships m
      where m.seller_user_id = v_auth
        and m.status = 'active'
    );
  end if;

  if to_regclass('public.users') is not null then
    if exists (
      select 1
      from public.users pu
      where pu.auth_user_id = v_auth
        and to_regprocedure('public._irp_user_account_ok(uuid)') is not null
        and not public._irp_user_account_ok(pu.id)
    ) then
      return '[]'::jsonb;
    end if;
  end if;

  if to_regclass('public.users') is not null and to_regclass('public.customers') is not null then
    v_is_customer := exists (
      select 1
      from public.users pu
      join public.customers c on c.company_id = pu.company_id
      where pu.auth_user_id = v_auth
        and not public._core_customer_relation_denied(c.status)
    );
  end if;

  if not v_is_customer and to_regclass('public.customers') is not null and v_email is not null then
    v_is_customer := exists (
      select 1
      from public.customers c
      where lower(c.email) = v_email
        and not public._core_customer_relation_denied(c.status)
    );
  end if;

  if v_is_customer and to_regclass('public.subscriptions') is not null then
    v_is_trial := exists (
      select 1
      from public.customers c
      join public.subscriptions s on s.customer_id = c.id
      where (lower(c.email) = v_email or c.company_id in (
              select pu.company_id from public.users pu where pu.auth_user_id = v_auth
            ))
        and lower(coalesce(s.status, '')) = 'trialing'
    );
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'title', a.title,
          'summary', a.summary,
          'category', a.category,
          'audience', a.audience,
          'audience_filters', a.audience_filters,
          'expire_at', a.expire_at
        )
        order by a.updated_at desc
      )
      from public.global_announcements a
      where a.status = 'published'
        and a.category in ('feature_release', 'growth_partner_update', 'system_update')
        and (a.publish_at is null or a.publish_at <= now())
        and (a.expire_at is null or a.expire_at > now())
        and (
          (a.audience = 'all_customers' and v_is_customer)
          or (a.audience = 'trial_customers' and v_is_trial)
          or (a.audience = 'sellers_and_app_customers' and (v_is_customer or v_is_seller))
          or (a.audience = 'growth_partners' and v_is_seller)
        )
        and (
          v_locale is null
          or nullif(trim(coalesce(a.audience_filters->>'language', '')), '') is null
          or lower(a.audience_filters->>'language') = v_locale
        )
        and (
          v_country is null
          or nullif(trim(coalesce(a.audience_filters->>'country', '')), '') is null
          or upper(a.audience_filters->>'country') = v_country
        )
        and coalesce(a.audience_filters->>'placement', '') <> ''
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.list_published_app_growth_recommendations(text, text) from public;
revoke all on function public.list_published_app_growth_recommendations(text, text) from anon;
grant execute on function public.list_published_app_growth_recommendations(text, text) to authenticated;
