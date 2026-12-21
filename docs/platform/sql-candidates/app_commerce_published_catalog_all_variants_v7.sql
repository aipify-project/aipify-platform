-- APPLY_BLOCKED — do not apply until exact owner YES.
-- V7 three-product catalog read: return every published offer for a family.
-- Does not publish offers, set purchasable, bind Stripe, enable checkout, or change prices.
-- Current live RPC keeps only the latest monthly and latest annual row per product_key.

create or replace function public.get_app_commerce_published_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public._presence_tenant_for_auth();
  if v_tenant is null then
    raise exception 'unauthorized';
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
            'prices', x.prices,
            'monthly', x.monthly,
            'annual', x.annual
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
          (
            select jsonb_agg(
              jsonb_build_object(
                'offer_id', p.offer_id,
                'amount', p.amount,
                'currency', p.currency,
                'interval', p.billing_interval,
                'market', p.market_code,
                'stripe_price_id', p.stripe_price_id,
                'trial_days', p.trial_days,
                'price_status', 'published',
                'purchasable', p.purchasable
              )
              order by p.billing_interval, p.amount, p.offer_id
            )
            from public.app_commerce_published_offers p
            where p.product_key = o.product_key
              and p.publication_status = 'published'
          ),
          '[]'::jsonb
        ) as prices,
        (
          select jsonb_build_object(
            'offer_id', m.offer_id,
            'amount', m.amount,
            'currency', m.currency,
            'interval', 'month',
            'market', m.market_code,
            'stripe_price_id', m.stripe_price_id,
            'trial_days', m.trial_days,
            'price_status', 'published'
          )
          from public.app_commerce_published_offers m
          where m.product_key = o.product_key
            and m.publication_status = 'published'
            and m.billing_interval = 'month'
          order by m.updated_at desc
          limit 1
        ) as monthly,
        (
          select jsonb_build_object(
            'offer_id', y.offer_id,
            'amount', y.amount,
            'currency', y.currency,
            'interval', 'year',
            'market', y.market_code,
            'stripe_price_id', y.stripe_price_id,
            'trial_days', y.trial_days,
            'price_status', 'published'
          )
          from public.app_commerce_published_offers y
          where y.product_key = o.product_key
            and y.publication_status = 'published'
            and y.billing_interval = 'year'
          order by y.updated_at desc
          limit 1
        ) as annual
      from public.app_commerce_published_offers o
      where o.publication_status = 'published'
      group by o.product_key
    ) x
  );
end;
$$;

revoke all on function public.get_app_commerce_published_catalog() from public, anon;
grant execute on function public.get_app_commerce_published_catalog() to authenticated, service_role;
