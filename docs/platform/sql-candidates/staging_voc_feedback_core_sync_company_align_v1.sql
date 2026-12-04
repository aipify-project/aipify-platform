-- AIPIFY Staging VOC Feedback Core Sync — COMPANY ALIGN (step 2)
-- Status: NOT APPLIED · requires YES_APPLY_STAGING_VOC_FEEDBACK_CORE_SYNC (ordered after base)
-- Target: staging:auedugihkduoaikfusqe
-- production=forbidden under this Staging token
--
-- Authoritative body: docs/platform/sql-candidates/submit_voc_feedback_company_id_alignment_v1.sql
-- Replaces submit_voc_feedback + get_customer_voc_feedback_history to resolve company_id via
-- _app_resolve_customer_tenant_for_auth() (ready_candidate) instead of _presence_tenant_for_auth().
-- Required so Staging diagnostic insert does not FK-fail against companies(id).

-- Voice of the Customer — company_id alignment for submit/history
-- Status: NOT APPLIED · requires separate exact owner YES
-- Target: Production qbcqoixhrvhnuwphefvw (Aipify Core)
--
-- Root cause (read-only inspect 2026-11-29):
--   submit_voc_feedback / get_customer_voc_feedback_history use
--   _presence_tenant_for_auth() which returns organization_id.
--   voc_feedback_submissions.company_id FK REFERENCES companies(id).
--   organizations.id never equals companies.id (0 overlap on Production).
--   Inserts fail FK → APP submit appears broken; table row_count = 0.
--
-- Fix: resolve company_id via _app_resolve_customer_tenant_for_auth()
--   (returns organization_id + company_id). Persist and filter on company_id.
-- Does NOT create a parallel feedback table. Does NOT enable email.
-- Does NOT change Platform Admin reply schema (no reply text column exists).
--
-- Preflight:
--   table voc_feedback_submissions exists
--   _app_resolve_customer_tenant_for_auth() returns company_id
--   skip if submit body already uses _app_resolve_customer_tenant_for_auth + company_id
-- Rollback: restore prior submit_voc_feedback / get_customer_voc_feedback_history bodies

create or replace function public.submit_voc_feedback(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resolve jsonb;
  v_company_id uuid;
  v_id uuid;
  v_type text;
  v_priority text;
  v_title text;
  v_description text;
  v_page_url text;
begin
  if auth.uid() is null then
    raise exception 'Not authorized';
  end if;

  v_resolve := public._app_resolve_customer_tenant_for_auth();
  if coalesce(v_resolve->>'resolution_state', '') <> 'ready_candidate'
     or nullif(v_resolve->>'company_id', '') is null then
    raise exception 'Not authorized';
  end if;

  v_company_id := (v_resolve->>'company_id')::uuid;

  if not exists (
    select 1
    from public.companies c
    where c.id = v_company_id
      and coalesce(c.is_platform, false) = false
  ) then
    raise exception 'Not authorized';
  end if;

  v_type := coalesce(nullif(trim(p_payload->>'feedback_type'), ''), 'general_feedback');
  if v_type not in (
    'bug_report', 'improvement_suggestion', 'feature_request',
    'compliment', 'usability_issue', 'general_feedback'
  ) then
    raise exception 'Invalid feedback type';
  end if;

  v_priority := coalesce(nullif(trim(p_payload->>'priority'), ''), 'medium');
  if v_priority not in ('low', 'medium', 'high') then
    raise exception 'Invalid priority';
  end if;

  v_title := left(coalesce(nullif(trim(p_payload->>'title'), ''), 'Feedback'), 200);
  v_description := left(coalesce(p_payload->>'description', ''), 8000);
  -- Path/context only — never query strings (tokens/secrets).
  v_page_url := left(split_part(coalesce(p_payload->>'page_url', ''), '?', 1), 500);
  v_page_url := split_part(v_page_url, '#', 1);

  insert into public.voc_feedback_submissions (
    company_id, user_id, feedback_type, title, description, priority,
    wants_response, page_url, browser_info, device_type, attachment_url
  ) values (
    v_company_id,
    auth.uid(),
    v_type,
    v_title,
    v_description,
    v_priority,
    coalesce((p_payload->>'wants_response')::boolean, false),
    v_page_url,
    left(coalesce(p_payload->>'browser_info', ''), 200),
    left(coalesce(p_payload->>'device_type', ''), 40),
    '' -- attachments not accepted on this path
  ) returning id into v_id;

  perform public._voc273_log_audit(v_id, 'feedback_submitted', 'Customer feedback submitted');

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'customer_status', 'received',
    'acknowledgement', true
  );
end;
$$;

create or replace function public.get_customer_voc_feedback_history()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_resolve jsonb;
  v_company_id uuid;
  v_items jsonb;
begin
  if auth.uid() is null then
    raise exception 'Not authorized';
  end if;

  v_resolve := public._app_resolve_customer_tenant_for_auth();
  if coalesce(v_resolve->>'resolution_state', '') <> 'ready_candidate'
     or nullif(v_resolve->>'company_id', '') is null then
    raise exception 'Not authorized';
  end if;

  v_company_id := (v_resolve->>'company_id')::uuid;

  select coalesce(jsonb_agg(
    public._voc273_build_feedback_row(f.id, true) order by f.created_at desc
  ), '[]'::jsonb)
  into v_items
  from (
    select f.id, f.created_at
    from public.voc_feedback_submissions f
    where f.company_id = v_company_id
      and f.user_id = auth.uid()
    order by f.created_at desc
    limit 50
  ) f;

  return jsonb_build_object('items', v_items);
end;
$$;

revoke all on function public.submit_voc_feedback(jsonb) from public, anon;
revoke all on function public.get_customer_voc_feedback_history() from public, anon;
grant execute on function public.submit_voc_feedback(jsonb) to authenticated;
grant execute on function public.get_customer_voc_feedback_history() to authenticated;

-- Reinforce: internal helpers remain non-executable
revoke all on function public._voc273_build_feedback_row(uuid, boolean) from public, anon, authenticated;
revoke all on function public._voc273_log_audit(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public._voc273_log_audit(uuid, text, text) from public, anon, authenticated;
