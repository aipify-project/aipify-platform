-- PREPARED_ONLY — do not apply until exact owner YES.
-- AIPIFY CSP: persist product scope on attribution links.
-- NO_PRODUCTION_WRITE until YES. NO backfill. NO history rewrite. NO rate/commission change.
-- Existing rows keep product_id NULL. Readers must treat NULL as unknown, never as all products.
-- MUST NOT be copied into supabase/migrations until separately approved apply.

alter table public.csp_attribution_links
  add column if not exists product_id uuid references public.csp_sales_products (id) on delete restrict;

create index if not exists csp_attribution_links_partner_product_channel_idx
  on public.csp_attribution_links (partner_id, product_id, channel_origin)
  where product_id is not null;

create unique index if not exists csp_attribution_links_active_product_channel_uidx
  on public.csp_attribution_links (partner_id, product_id, channel_origin)
  where active and product_id is not null;

create or replace function public.csp_create_attribution_link(p_product_id uuid, p_channel text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_partner public.csp_partner_profiles%rowtype;
  v_prod public.csp_sales_products%rowtype;
  v_existing public.csp_attribution_links%rowtype;
  v_channel text := lower(btrim(coalesce(p_channel, '')));
  v_code text;
  v_link_id uuid;
  v_try integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;

  if v_channel not in (
    'facebook','instagram','x','snapchat','tiktok','linkedin','email','qr','other',
    'referral_link','partner_code'
  ) then
    return jsonb_build_object('found', false, 'error', 'invalid_channel');
  end if;

  select * into v_partner from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;
  if v_partner.status not in ('approved','active','certified') then
    return jsonb_build_object('found', false, 'error', 'partner_not_approved');
  end if;

  select * into v_prod from public.csp_sales_products where id = p_product_id;
  if not found or not v_prod.published then
    return jsonb_build_object('found', false, 'error', 'product_not_available');
  end if;

  if not exists (
    select 1 from public.csp_product_certifications c
    where c.partner_id = v_partner.id and c.product_id = v_prod.id and c.status = 'passed'
  ) then
    return jsonb_build_object('found', false, 'error', 'certification_required');
  end if;

  select * into v_existing
  from public.csp_attribution_links
  where partner_id = v_partner.id
    and product_id = v_prod.id
    and channel_origin = v_channel
    and active
  order by created_at desc
  limit 1;
  if found then
    return jsonb_build_object(
      'found', true, 'link_id', v_existing.id, 'code', v_existing.code,
      'path', '/r/' || v_existing.code, 'channel', v_existing.channel_origin,
      'product_key', v_prod.product_key, 'reused', true
    );
  end if;

  loop
    v_try := v_try + 1;
    v_code := 'csp-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    begin
      insert into public.csp_attribution_links (partner_id, code, channel_origin, product_id)
      values (v_partner.id, v_code, v_channel, v_prod.id)
      returning id into v_link_id;
      exit;
    exception when unique_violation then
      select * into v_existing
      from public.csp_attribution_links
      where partner_id = v_partner.id
        and product_id = v_prod.id
        and channel_origin = v_channel
        and active
      order by created_at desc
      limit 1;
      if found then
        return jsonb_build_object(
          'found', true, 'link_id', v_existing.id, 'code', v_existing.code,
          'path', '/r/' || v_existing.code, 'channel', v_existing.channel_origin,
          'product_key', v_prod.product_key, 'reused', true
        );
      end if;
      if v_try >= 5 then
        return jsonb_build_object('found', false, 'error', 'link_code_generation_failed');
      end if;
    end;
  end loop;

  perform public._csp_audit(v_uid, 'partner', 'attribution_link_created',
    'csp_attribution_links', v_link_id,
    jsonb_build_object('channel', v_channel, 'product_key', v_prod.product_key));

  return jsonb_build_object(
    'found', true, 'link_id', v_link_id, 'code', v_code,
    'path', '/r/' || v_code, 'channel', v_channel, 'product_key', v_prod.product_key,
    'reused', false
  );
end;
$$;

revoke all on function public.csp_create_attribution_link(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.csp_create_attribution_link(uuid, text) to authenticated;

create or replace function public.csp_get_partner_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p public.csp_partner_profiles%rowtype;
  v_bank public.csp_partner_bank_profiles%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;

  select * into v_p from public.csp_partner_profiles where auth_user_id = v_uid;
  if not found then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;

  select * into v_bank
  from public.csp_partner_bank_profiles
  where partner_id = v_p.id and superseded_at is null;

  return jsonb_build_object(
    'found', true,
    'partner', jsonb_build_object(
      'id', v_p.id,
      'display_name', v_p.display_name,
      'country', v_p.country,
      'status', v_p.status,
      'created_at', v_p.created_at
    ),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'product_key', p.product_key,
        'fixed_commission_amount', p.fixed_commission_amount,
        'currency', p.currency,
        'certification_status', coalesce(c.status, 'not_started')
      ) order by p.product_key)
      from public.csp_sales_products p
      left join public.csp_product_certifications c
        on c.product_id = p.id and c.partner_id = v_p.id
      where p.published
    ), '[]'::jsonb),
    'certifications', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_id', c.product_id,
        'product_key', p.product_key,
        'status', c.status,
        'score', c.score,
        'passed_at', c.passed_at
      ) order by p.product_key)
      from public.csp_product_certifications c
      join public.csp_sales_products p on p.id = c.product_id
      where c.partner_id = v_p.id
    ), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'code', l.code,
        'channel_origin', l.channel_origin,
        'product_id', l.product_id,
        'product_key', p.product_key,
        'active', l.active,
        'created_at', l.created_at
      ) order by l.created_at desc)
      from public.csp_attribution_links l
      left join public.csp_sales_products p on p.id = l.product_id
      where l.partner_id = v_p.id
    ), '[]'::jsonb),
    'sales_summary', jsonb_build_object(
      'by_status', coalesce((
        select jsonb_object_agg(s.status, s.n)
        from (
          select status, count(*) as n
          from public.csp_qualified_sales
          where partner_id = v_p.id
          group by status
        ) s
      ), '{}'::jsonb),
      'ledger_balance_by_currency', coalesce((
        select jsonb_object_agg(l.currency, l.total)
        from (
          select currency, sum(amount) as total
          from public.csp_commission_ledger
          where partner_id = v_p.id
          group by currency
        ) l
      ), '{}'::jsonb)
    ),
    'bank_profile', jsonb_build_object(
      'has_profile', v_bank.id is not null,
      'status', v_bank.status
    )
  );
end;
$$;

revoke all on function public.csp_get_partner_overview() from public, anon, authenticated, service_role;
grant execute on function public.csp_get_partner_overview() to authenticated;
