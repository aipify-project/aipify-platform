-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Seller authorized recruiting companies projection for Seller Panel / Academy soft join.
-- Feature owner: Agent 1 (CUSTOMER APP / Core). Agent 7 MUST NOT create a parallel RPC.
-- Staging: auedugihkduoaikfusqe (already LIVE) · Production: qbcqoixhrvhnuwphefvw (this candidate)
-- Depends: sales_partner_program_memberships, sales_partner_programs
-- Soft depends (graceful empty): organizations, sales_partner_program_branding,
--   sales_partner_merchant_sales_links
-- Does NOT invite, email, Stripe, commission math, or Academy catalog DDL.

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_program_memberships') is null then
    raise exception 'dependency_missing_sales_partner_program_memberships' using errcode = 'P0001';
  end if;
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
end
$preflight$;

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
          'referral_token', nullif(btrim(coalesce(lnk.token, '')), ''),
          'referral_channel', case
            when nullif(btrim(coalesce(lnk.token, '')), '') is null then null
            else 'merchant_referral'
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
      where m.seller_user_id = v_uid
        and m.role = 'seller'
        and m.status = 'active'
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

commit;
