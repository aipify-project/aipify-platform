-- APP read projection for published Platform growth content.
-- Reuses public.global_announcements. Does not create a campaign table.
-- Ordinary APP code calls this RPC and fails closed until it exists.

create or replace function public.get_app_published_platform_content(
  p_locale text default 'en',
  p_placement text default 'app_home'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_placement text := lower(coalesce(nullif(trim(p_placement), ''), 'app_home'));
  v_locale text := lower(coalesce(nullif(trim(p_locale), ''), 'en'));
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  return jsonb_build_object(
    'items',
    coalesce(
      (
        select jsonb_agg(item order by item->>'published_at' desc)
        from (
          select jsonb_build_object(
            'id', a.id::text,
            'title', a.title,
            'summary', a.summary,
            'body', coalesce(nullif(a.summary, ''), a.full_content),
            'cta_label', coalesce(a.audience_filters->>'cta_label', ''),
            'destination_key', coalesce(a.audience_filters->>'destination_key', ''),
            'locale', coalesce(a.audience_filters->>'locale', a.audience_filters->>'language', v_locale),
            'placement', coalesce(a.audience_filters->>'placement', ''),
            'published_at', coalesce(a.publish_at, a.updated_at)
          ) as item
          from public.global_announcements a
          where a.status = 'published'
            and a.audience in ('all_customers', 'trial_customers')
            and (a.publish_at is null or a.publish_at <= now())
            and (a.expire_at is null or a.expire_at > now())
            and coalesce(a.audience_filters->>'placement', '') = v_placement
            and (
              coalesce(a.audience_filters->>'locale', a.audience_filters->>'language', '') = ''
              or lower(coalesce(a.audience_filters->>'locale', a.audience_filters->>'language')) = v_locale
            )
            and coalesce(a.audience_filters->>'destination_key', '') in (
              'app.store',
              'app.seller_program',
              'app.seller_workspace',
              'app.seller_status',
              'app.academy',
              'app.help',
              'app.profile'
            )
            and coalesce(a.audience_filters->>'cta_label', '') <> ''
          order by coalesce(a.publish_at, a.updated_at) desc
          limit 8
        ) published
      ),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.get_app_published_platform_content(text, text) from public, anon;
grant execute on function public.get_app_published_platform_content(text, text) to authenticated;
