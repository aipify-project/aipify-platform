-- =============================================================================
-- Company Seller Commission Terms — approval → membership → acceptance bind
-- Additive Staging candidate (Agent 1). Depends on terms_v1 + recruitment_gate.
-- Token gate: YES_STAGING_SELLER_COMMISSION_TERMS_SQL
-- Does NOT touch product commission calculation / settlement history.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Agent 7 UI aliases → Agent 1 Core (one data source)
-- ---------------------------------------------------------------------------
create or replace function public.get_sales_partner_seller_commission_terms_bundle(
  p_language text default 'en'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_raw jsonb;
  v_locale text := lower(trim(coalesce(nullif(p_language, ''), 'en')));
begin
  v_raw := public.get_sales_partner_seller_commission_terms('tenant_commercial', v_locale);
  return jsonb_build_object(
    'ok', coalesce((v_raw->>'ok')::boolean, true),
    'draft', v_raw->'draft',
    'published', v_raw->'published',
    'history', coalesce(v_raw->'history', '[]'::jsonb),
    'publication_status', v_raw->'publication_status',
    'organization_id', v_raw->'organization_id',
    'program_id', v_raw->'program_id',
    'document_id', v_raw->'document_id'
  );
end;
$function$;

create or replace function public.upsert_sales_partner_seller_commission_terms_draft(
  p_title text,
  p_body_html text,
  p_language text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_raw jsonb;
  v_locale text := lower(trim(coalesce(nullif(p_language, ''), 'en')));
begin
  v_raw := public.save_sales_partner_seller_commission_terms_draft(
    p_title,
    v_locale,
    p_body_html,
    p_idempotency_key,
    'tenant_commercial',
    null
  );
  return jsonb_build_object(
    'ok', coalesce((v_raw->>'ok')::boolean, false),
    'persisted', coalesce((v_raw->>'persisted')::boolean, false),
    'reason', v_raw->'reason',
    'draft', v_raw->'draft',
    'published', v_raw->'published'
  );
end;
$function$;

revoke all on function public.get_sales_partner_seller_commission_terms_bundle(text) from public, anon;
grant execute on function public.get_sales_partner_seller_commission_terms_bundle(text) to authenticated;

revoke all on function public.upsert_sales_partner_seller_commission_terms_draft(text, text, text, text) from public, anon;
grant execute on function public.upsert_sales_partner_seller_commission_terms_draft(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- decide_sales_partner_seller_application
-- On approve: create/reactivate seller membership + bind terms acceptances
-- ---------------------------------------------------------------------------
create or replace function public.decide_sales_partner_seller_application(
  p_application_id uuid,
  p_decision text,
  p_confirmation boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_decision text;
  v_row public.sales_partner_seller_applications%rowtype;
  v_seller_uid uuid;
  v_membership_id uuid;
  v_capacity jsonb;
  v_membership_status text := null;
  v_acceptances_bound integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_decision := lower(trim(coalesce(p_decision, '')));
  if v_decision not in ('approved', 'declined') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_decision');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_seller_applications a
  where a.id = p_application_id
    and a.owner_tenant_id = v_org
    and a.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'application_not_found');
  end if;
  if v_row.status <> 'pending' then
    return jsonb_build_object(
      'ok', true,
      'persisted', false,
      'reason', 'already_decided',
      'status', v_row.status
    );
  end if;

  update public.sales_partner_seller_applications
  set status = v_decision,
      decided_at = now(),
      decided_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  if v_decision = 'approved' then
    v_seller_uid := v_row.applicant_auth_user_id;
    if v_seller_uid is null then
      select u.id into v_seller_uid
      from auth.users u
      where lower(u.email) = lower(v_row.applicant_email)
      limit 1;
    end if;

    if v_seller_uid is not null then
      begin
        v_capacity := public.activate_sales_partner_seller_seat(v_program, v_seller_uid, 'seller');
      exception
        when others then
          v_capacity := jsonb_build_object('ok', false, 'error', 'membership_activation_failed');
      end;

      -- Already-active seller is success for approval chain (idempotent).
      if coalesce((v_capacity->>'ok')::boolean, false) is not true
         and coalesce(v_capacity->>'error', '') is distinct from 'seller_already_active' then
        update public.sales_partner_seller_applications
        set status = 'pending',
            decided_at = null,
            decided_by_auth_user_id = null,
            updated_at = now()
        where id = v_row.id;
        return jsonb_build_object(
          'ok', false,
          'persisted', false,
          'reason', coalesce(v_capacity->>'error', 'seller_capacity_blocked'),
          'capacity', v_capacity
        );
      end if;

      v_membership_id := coalesce(
        nullif(v_capacity->>'membership_id', '')::uuid,
        (
          select m.id
          from public.sales_partner_program_memberships m
          where m.program_id = v_program
            and m.seller_user_id = v_seller_uid
          limit 1
        )
      );
      v_membership_status := 'active';

      -- Bind application acceptances to the seller user (preserves history rows).
      update public.sales_partner_seller_commission_terms_acceptances a
      set seller_user_id = v_seller_uid
      where a.application_id = v_row.id
        and a.organization_id = v_org
        and a.program_id = v_program
        and (a.seller_user_id is null or a.seller_user_id = v_seller_uid);

      get diagnostics v_acceptances_bound = row_count;

      -- If apply wrote columns on the application but acceptance row is missing, create it.
      if v_row.accepted_terms_version_id is not null
         and not exists (
           select 1
           from public.sales_partner_seller_commission_terms_acceptances a
           where a.application_id = v_row.id
         ) then
        insert into public.sales_partner_seller_commission_terms_acceptances (
          organization_id,
          program_id,
          application_id,
          seller_user_id,
          applicant_identity,
          version_id,
          version_number,
          content_hash,
          accepted_locale,
          acceptance_action,
          accepted_at
        )
        select
          v_org,
          v_program,
          v_row.id,
          v_seller_uid,
          lower(v_row.applicant_email),
          v.id,
          v.version_number,
          v.content_hash,
          coalesce(nullif(lower(trim(v_row.accepted_terms_locale)), ''), v.locale, 'en'),
          'accept',
          coalesce(v_row.accepted_terms_at, timezone('utc', now()))
        from public.sales_partner_seller_commission_terms_versions v
        where v.id = v_row.accepted_terms_version_id
          and v.organization_id = v_org
          and v.program_id = v_program;
        get diagnostics v_acceptances_bound = row_count;
      end if;
    else
      v_membership_status := 'pending_user';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'application', jsonb_build_object(
      'id', v_row.id,
      'status', v_row.status,
      'decided_at', v_row.decided_at
    ),
    'membership', case
      when v_decision <> 'approved' then null
      else jsonb_build_object(
        'id', v_membership_id,
        'seller_user_id', v_seller_uid,
        'status', v_membership_status,
        'acceptances_bound', v_acceptances_bound
      )
    end
  );
end;
$function$;

revoke all on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) from public, anon;
grant execute on function public.decide_sales_partner_seller_application(uuid, text, boolean, text) to authenticated;

commit;
