-- Verify seller invitation email bind V2. Read-only.

select jsonb_build_object(
  'email_bind_present', to_regprocedure('public.accept_sales_partner_seller_invitation(text)') is not null,
  'invitee_email_checked', (
    select pg_get_functiondef(p.oid) like '%invitee_email%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_sales_partner_seller_invitation'
  ),
  'inactive_membership_protected', (
    select pg_get_functiondef(p.oid) like '%membership_inactive%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'accept_sales_partner_seller_invitation'
  )
) as verify;
