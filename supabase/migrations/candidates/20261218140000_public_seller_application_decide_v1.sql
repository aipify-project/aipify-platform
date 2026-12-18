-- PUBLIC SELLER APPLICATION DECIDE V1
-- Platform operators set growth_partner_app_profiles.partner_status for public
-- Aipify seller applications. Email send stays in APP (deliverGpSellerConfirmationEmail).
-- Nondestructive. No auth/billing/Stripe changes.

create or replace function public.decide_platform_public_seller_application(
  p_profile_id uuid,
  p_status text,
  p_reason text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.growth_partner_app_profiles%rowtype;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_customer_number text;
  v_prev text;
begin
  perform public._ppsf258_require_platform_access();

  if p_profile_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_profile');
  end if;

  if v_status not in (
    'certification_required',
    'under_review',
    'needs_information',
    'approved',
    'rejected',
    'suspended'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;

  if v_status in ('rejected', 'needs_information', 'suspended')
     and (v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500) then
    return jsonb_build_object('ok', false, 'reason', 'reason_required');
  end if;

  select * into v_row
  from public.growth_partner_app_profiles
  where id = p_profile_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  v_prev := v_row.partner_status;

  if v_prev is not distinct from v_status then
    select c.customer_number into v_customer_number
    from public.customers c
    where c.id = v_row.organization_id
    limit 1;

    return jsonb_build_object(
      'ok', true,
      'unchanged', true,
      'profile_id', v_row.id,
      'organization_id', v_row.organization_id,
      'partner_status', v_row.partner_status,
      'previous_status', v_prev,
      'email', v_row.email,
      'full_name', v_row.full_name,
      'application_reference', coalesce(v_customer_number, 'SEL-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 8))),
      'idempotency_key', nullif(btrim(coalesce(p_idempotency_key, '')), '')
    );
  end if;

  update public.growth_partner_app_profiles
  set partner_status = v_status,
      profile_metadata = coalesce(profile_metadata, '{}'::jsonb)
        || jsonb_build_object(
          'last_decision_status', v_status,
          'last_decision_reason', v_reason,
          'last_decision_at', timezone('utc', now()),
          'last_decision_idempotency_key', nullif(btrim(coalesce(p_idempotency_key, '')), '')
        ),
      updated_at = timezone('utc', now())
  where id = v_row.id
  returning * into v_row;

  select c.customer_number into v_customer_number
  from public.customers c
  where c.id = v_row.organization_id
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'unchanged', false,
    'profile_id', v_row.id,
    'organization_id', v_row.organization_id,
    'partner_status', v_row.partner_status,
    'previous_status', v_prev,
    'email', v_row.email,
    'full_name', v_row.full_name,
    'application_reference', coalesce(v_customer_number, 'SEL-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 8))),
    'reason', v_reason,
    'idempotency_key', nullif(btrim(coalesce(p_idempotency_key, '')), '')
  );
end;
$$;

revoke all on function public.decide_platform_public_seller_application(uuid, text, text, text)
  from public, anon;
grant execute on function public.decide_platform_public_seller_application(uuid, text, text, text)
  to authenticated;
