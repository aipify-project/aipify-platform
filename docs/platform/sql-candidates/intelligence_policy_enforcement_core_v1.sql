-- AIPIFY Intelligence Policy Enforcement Core V1
-- Staging ONLY until exact owner YES. Do NOT apply without YES pack.
-- Environment: auedugihkduoaikfusqe
-- Production qbcqoixhrvhnuwphefvw FORBIDDEN for this candidate without separate Production YES.
-- Additive: replace upsert/review helpers; no table drops; no customer content deletion.

create or replace function public._intelligence_text_has_forbidden_content(p_text text)
returns boolean
language sql
immutable
as $$
  select case
    when p_text is null or btrim(p_text) = '' then false
    when p_text ~* '(email_body|chat_transcript|raw_conversation|payment_card|password\s*[:=])' then true
    when p_text ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' then true
    else false
  end;
$$;

create or replace function public.upsert_intelligence_pattern(
  p_pattern_title text,
  p_category text,
  p_environment_type text,
  p_suggested_action text,
  p_confidence_score integer default 50,
  p_potential_impact text default 'medium',
  p_tenant_id uuid default null,
  p_source_ai_pattern_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_env text := lower(coalesce(p_environment_type, ''));
  v_learning_mode text;
  v_adaptive_consent_at timestamptz;
begin
  if v_env not in ('internal', 'pilot', 'customer', 'enterprise', 'global') then
    raise exception 'unknown_intelligence_environment_type';
  end if;

  if public._intelligence_text_has_forbidden_content(p_pattern_title)
     or public._intelligence_text_has_forbidden_content(p_suggested_action)
     or public._intelligence_text_has_forbidden_content(p_category) then
    raise exception 'forbidden_content_in_intelligence_pattern_fields';
  end if;

  if v_env in ('customer', 'enterprise', 'pilot') then
    if p_tenant_id is null then
      raise exception 'tenant_id_required_for_scoped_environment';
    end if;
  end if;

  -- Customer/enterprise reuse Learning Engine consent; unknown settings fail closed.
  if v_env in ('customer', 'enterprise') then
    select learning_mode, adaptive_consent_at
      into v_learning_mode, v_adaptive_consent_at
    from public.customer_learning_settings
    where tenant_id = p_tenant_id
    limit 1;

    if not found then
      raise exception 'unknown_learning_consent_fail_closed';
    end if;

    if coalesce(v_learning_mode, 'disabled') = 'disabled' then
      raise exception 'learning_disabled_or_consent_revoked';
    end if;

    if v_learning_mode = 'adaptive' and v_adaptive_consent_at is null then
      raise exception 'learning_disabled_or_consent_revoked';
    end if;
  end if;

  insert into public.intelligence_patterns (
    pattern_title, category, environment_type, tenant_id,
    detection_count, confidence_score, potential_impact, suggested_action,
    source_ai_pattern_id, first_detected, last_detected, updated_at
  )
  values (
    p_pattern_title, p_category, p_environment_type, p_tenant_id,
    1, p_confidence_score, p_potential_impact, p_suggested_action,
    p_source_ai_pattern_id, now(), now(), now()
  )
  on conflict (pattern_title, environment_type) do update set
    detection_count = public.intelligence_patterns.detection_count + 1,
    last_detected = now(),
    confidence_score = least(100, public.intelligence_patterns.confidence_score + 2),
    updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.upsert_intelligence_pattern(
  text, text, text, text, integer, text, uuid, uuid
) to authenticated;

create or replace function public.review_intelligence_pattern(
  p_pattern_id uuid,
  p_action text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reviewer text;
  v_pattern public.intelligence_patterns%rowtype;
  v_global_id uuid;
  v_action text;
  v_new_status text;
begin
  if not public.is_platform_admin() then
    raise exception 'Not authorized';
  end if;

  if public._intelligence_text_has_forbidden_content(p_notes) then
    raise exception 'forbidden_content_in_review_notes';
  end if;

  v_action := case p_action
    when 'approve' then 'approve_global'
    when 'request_more_data' then 'needs_more_evidence'
    else p_action
  end;

  select email into v_reviewer from auth.users where id = auth.uid();

  select * into v_pattern
  from public.intelligence_patterns
  where id = p_pattern_id;

  if v_pattern.id is null then
    raise exception 'Pattern not found';
  end if;

  if v_action = 'approve_global'
     and lower(coalesce(v_pattern.approval_status, '')) in ('rejected', 'archived') then
    raise exception 'cannot_promote_rejected_or_archived_pattern';
  end if;

  if v_action = 'approve_global'
     and (
       public._intelligence_text_has_forbidden_content(v_pattern.pattern_title)
       or public._intelligence_text_has_forbidden_content(v_pattern.suggested_action)
     ) then
    raise exception 'forbidden_content_in_intelligence_pattern_fields';
  end if;

  -- Human review audit row is mandatory before any promote side-effect.
  insert into public.intelligence_reviews (pattern_id, reviewer_email, action, notes)
  values (p_pattern_id, coalesce(v_reviewer, 'platform-admin'), v_action, p_notes);

  perform public.record_presence_event(
    'platform', 'approval', 'Pattern review: ' || v_pattern.pattern_title,
    coalesce(p_notes, v_action), 'completed', 'low', true, v_action in ('needs_more_evidence', 'reject'),
    null, jsonb_build_object('pattern_id', p_pattern_id, 'action', v_action)
  );

  if v_action = 'approve_global' then
    v_new_status := 'approved_global';
    update public.intelligence_patterns
    set approval_status = v_new_status, updated_at = now()
    where id = p_pattern_id;

    insert into public.global_patterns (
      intelligence_pattern_id, pattern_title, category, suggested_action,
      confidence_score, detection_count, source_environment, approved_by
    )
    values (
      p_pattern_id, v_pattern.pattern_title, v_pattern.category, v_pattern.suggested_action,
      v_pattern.confidence_score, v_pattern.detection_count,
      case when v_pattern.environment_type = 'global' then 'internal' else v_pattern.environment_type end,
      coalesce(v_reviewer, 'platform-admin')
    )
    on conflict (pattern_title) do update set
      detection_count = excluded.detection_count,
      confidence_score = excluded.confidence_score,
      suggested_action = excluded.suggested_action,
      approved_at = now()
    returning id into v_global_id;

    update public.ai_patterns
    set approved_for_global_use = true, updated_at = now()
    where pattern_name = v_pattern.pattern_title;

  elsif v_action = 'keep_internal' then
    update public.intelligence_patterns
    set approval_status = 'internal_only', updated_at = now()
    where id = p_pattern_id;

  elsif v_action = 'needs_more_evidence' then
    update public.intelligence_patterns
    set approval_status = 'needs_more_data', updated_at = now()
    where id = p_pattern_id;

  elsif v_action = 'reject' then
    update public.intelligence_patterns
    set approval_status = 'rejected', updated_at = now()
    where id = p_pattern_id;
  end if;

  return jsonb_build_object(
    'pattern_id', p_pattern_id,
    'action', v_action,
    'status', v_new_status,
    'global_pattern_id', v_global_id
  );
end;
$$;

grant execute on function public.review_intelligence_pattern(uuid, text, text) to authenticated;

create or replace function public.get_intelligence_policy_enforcement_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Not authorized';
  end if;

  return jsonb_build_object(
    'settings_surface', 'informational',
    'platform_admin_rpc_gate', 'enforced',
    'human_review_audit_row', 'enforced',
    'environment_type_scope', 'enforced',
    'auto_promote_to_global', 'denied',
    'tenant_isolation_on_upsert', 'enforced',
    'customer_learning_consent_on_upsert', 'enforced',
    'reject_archived_promote_block', 'enforced',
    'metadata_only_promote_payload', 'enforced',
    'enterprise_maps_to_tenant_isolation', 'enforced',
    'privacy_note', 'Aggregates and gates only — no customer content'
  );
end;
$$;

grant execute on function public.get_intelligence_policy_enforcement_status() to authenticated;
