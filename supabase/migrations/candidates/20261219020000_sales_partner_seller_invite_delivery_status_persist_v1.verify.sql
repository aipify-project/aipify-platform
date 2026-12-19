select jsonb_build_object(
  'persist_rpc', to_regprocedure('public.record_sales_partner_seller_invitation_delivery(uuid,text)') is not null,
  'invitations_table', to_regclass('public.sales_partner_seller_invitations') is not null,
  'delivery_status_check', (
    select pg_get_constraintdef(oid)
    from pg_constraint
    where conrelid = 'public.sales_partner_seller_invitations'::regclass
      and conname like '%delivery_status%'
    limit 1
  )
) as r;
