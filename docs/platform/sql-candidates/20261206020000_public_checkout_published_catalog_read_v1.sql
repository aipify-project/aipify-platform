-- AIPIFY_GLOBAL_CHECKOUT_OPERATIONAL_COMPLETION_V2
-- Guest/public checkout published catalog read (service_role only)
-- PREPARED — Staging first: auedugihkduoaikfusqe
-- Does NOT invent prices. Returns only publication_status=published rows.
-- No org invent. No anon/authenticated execute.

begin;

create or replace function public.get_public_checkout_published_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Service-role guest checkout only. No tenant invent.
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden';
  end if;

  return (
    select jsonb_build_object(
      'products',
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', x.product_key,
            'product_key', x.product_key,
            'category', x.category_id,
            'name', x.title,
            'description', x.description,
            'image_path', x.image_path,
            'features', x.features,
            'published', true,
            'publication_status', 'published',
            'purchasable', x.purchasable,
            'prices', x.prices
          )
          order by x.product_key
        ),
        '[]'::jsonb
      )
    )
    from (
      select
        o.product_key,
        max(o.category_id) as category_id,
        max(o.title) as title,
        max(o.description) as description,
        max(o.image_path) as image_path,
        coalesce(
          (
            select f.features
            from public.app_commerce_published_offers f
            where f.product_key = o.product_key
              and f.publication_status = 'published'
            order by f.updated_at desc
            limit 1
          ),
          '[]'::jsonb
        ) as features,
        bool_or(o.purchasable) as purchasable,
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'offer_id', o.offer_id,
              'amount', o.amount,
              'currency', o.currency,
              'interval', o.billing_interval,
              'market', o.market_code,
              'stripe_price_id', o.stripe_price_id,
              'trial_days', o.trial_days,
              'price_status', 'published',
              'purchasable', o.purchasable
            )
            order by o.billing_interval, o.offer_id
          ),
          '[]'::jsonb
        ) as prices
      from public.app_commerce_published_offers o
      where o.publication_status = 'published'
      group by o.product_key
    ) x
  );
end;
$$;

revoke all on function public.get_public_checkout_published_catalog() from public, anon, authenticated;
grant execute on function public.get_public_checkout_published_catalog() to service_role;

commit;
