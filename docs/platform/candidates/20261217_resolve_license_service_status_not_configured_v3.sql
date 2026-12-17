-- AIPIFY AGENT 2 V3 — optional Core license default repair (PROTECTED)
-- Intent: missing subscription must not present as paused Business.
-- Do NOT apply without exact owner YES + YES pack documentation.
-- Nondestructive: replaces function bodies only; no data mutation.

create or replace function public.resolve_license_service_status(p_customer_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions;
  v_overdue_since timestamptz;
  v_days_overdue integer;
begin
  select * into v_sub
  from public.subscriptions s
  where s.customer_id = p_customer_id;

  -- No subscription row → not configured (never "paused").
  if v_sub.id is null then
    return 'not_configured';
  end if;

  if v_sub.status in ('active', 'trialing') then
    return 'active';
  end if;

  select min(inv.due_date)::timestamptz into v_overdue_since
  from public.invoices inv
  where inv.customer_id = p_customer_id
    and inv.status = 'overdue';

  v_overdue_since := coalesce(v_overdue_since, v_sub.payment_overdue_since, v_sub.updated_at);

  if v_sub.status = 'past_due' or v_overdue_since is not null then
    v_days_overdue := greatest(
      0,
      floor(extract(epoch from (now() - coalesce(v_overdue_since, now()))) / 86400)::integer
    );
    if v_days_overdue <= 3 then
      return 'grace_period';
    end if;
    return 'paused';
  end if;

  if v_sub.status in ('paused', 'cancelled') then
    return 'paused';
  end if;

  return 'active';
end;
$$;

revoke execute on function public.resolve_license_service_status(uuid) from public, anon;

notify pgrst, 'reload schema';
