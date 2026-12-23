-- PREPARED_ONLY candidate for list_seller_authorized_related_memberships_v1
-- Lists the authenticated seller's related tenant_commercial memberships,
-- including live Core statuses invited / waitlist / inactive / removed.
-- Does not grant sales rights. Referral tokens stay limited to active memberships.
-- APPLY_BLOCKED until exact owner YES, and only after PR #1528 TypeScript
-- membership_status mapping is LIVE on both Production projects.
-- Staging first. Production needs a separate exact YES after Staging proof.
-- NO_PRODUCTION_WRITE until that YES.

do $$
begin
  if to_regprocedure('public.list_seller_authorized_companies()') is null then
    raise exception 'preflight_list_seller_authorized_companies_missing' using errcode = 'P0001';
  end if;
  if md5(pg_get_functiondef('public.list_seller_authorized_companies()'::regprocedure))
     <> '1592332aa3f5d4850c2b6cb8d6a29180' then
    raise exception 'preflight_list_seller_authorized_companies_body_mismatch' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.list_seller_authorized_companies()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'companies', '[]'::jsonb);
  end if;

  if to_regclass('public.sales_partner_program_memberships') is null
     or to_regclass('public.sales_partner_programs') is null then
    return jsonb_build_object(
      'ok', true,
      'companies', '[]'::jsonb,
      'note', 'merchant_membership_tables_unavailable'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'companies', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'company_id', p.owner_tenant_id::text,
          'display_name', coalesce(
            nullif(btrim(coalesce(b.company_name, '')), ''),
            nullif(btrim(coalesce(o.name, '')), ''),
            p.owner_tenant_id::text
          ),
          'logo_url', nullif(btrim(coalesce(b.logo_path, '')), ''),
          'referral_token', case
            when m.status = 'active' then nullif(btrim(coalesce(lnk.token, '')), '')
            else null
          end,
          'referral_channel', case
            when m.status = 'active'
              and nullif(btrim(coalesce(lnk.token, '')), '') is not null
              then 'merchant_referral'
            else null
          end,
          'program_id', p.id::text,
          'membership_id', m.id::text,
          'membership_status', m.status
        )
        order by coalesce(
          nullif(btrim(coalesce(b.company_name, '')), ''),
          nullif(btrim(coalesce(o.name, '')), ''),
          p.owner_tenant_id::text
        )
      )
      from public.sales_partner_program_memberships m
      join public.sales_partner_programs p on p.id = m.program_id
      left join public.organizations o on o.id = p.owner_tenant_id
      left join lateral (
        select sb.company_name, sb.logo_path
        from public.sales_partner_program_branding sb
        where sb.owner_organization_id = p.owner_tenant_id
          and sb.program_key = 'tenant_commercial'
        limit 1
      ) b on true
      left join lateral (
        select t.token
        from public.sales_partner_merchant_sales_links t
        where t.program_id = p.id
          and t.owner_tenant_id = p.owner_tenant_id
          and t.seller_membership_id = m.id
          and t.status = 'active'
        order by t.updated_at desc nulls last
        limit 1
      ) lnk on true
      where public._sp_canonical_auth_user_id(m.seller_user_id) = v_uid
        and m.role = 'seller'
        and m.status in ('active', 'invited', 'waitlist', 'inactive', 'removed')
        and p.kind = 'tenant_commercial'
        and coalesce(p.active, true) is true
    ), '[]'::jsonb)
  );
exception
  when undefined_table or undefined_column then
    return jsonb_build_object(
      'ok', true,
      'companies', '[]'::jsonb,
      'note', 'authorized_companies_projection_partial'
    );
end;
$function$;

revoke all on function public.list_seller_authorized_companies() from public;
revoke all on function public.list_seller_authorized_companies() from anon;
grant execute on function public.list_seller_authorized_companies() to authenticated;
