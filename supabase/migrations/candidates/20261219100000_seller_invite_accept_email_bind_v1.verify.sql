select
  (pg_get_functiondef('public.accept_sales_partner_seller_invitation(text)'::regprocedure)
    like '%email_mismatch%') as email_bind_present,
  (pg_get_functiondef('public.accept_sales_partner_seller_invitation(text)'::regprocedure)
    like '%invitee_email%') as invitee_email_checked;
