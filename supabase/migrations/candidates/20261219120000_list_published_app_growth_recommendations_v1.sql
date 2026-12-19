-- APP read of published Platform growth recommendations.
-- PREPARED ONLY — do not apply without exact owner YES.
-- Staging first, then a separate Production YES.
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
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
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
        and a.audience in ('all_customers', 'trial_customers', 'sellers_and_app_customers', 'growth_partners')
        and a.category in ('feature_release', 'growth_partner_update', 'system_update')
        and (a.publish_at is null or a.publish_at <= now())
        and (a.expire_at is null or a.expire_at > now())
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
