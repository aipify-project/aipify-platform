-- YES REQUIRED — Voice of the Customer reply_customer RPC (Agent 3)
-- Target: Production qbcqoixhrvhnuwphefvw (name Staging separately if desired)
-- Status: NOT APPLIED · requires separate exact owner YES naming this file SHA256
--
-- CANONICAL SCHEMA (apply first if columns absent):
--   docs/platform/sql-candidates/voc_feedback_admin_reply_text_v1.sql
--   SHA256 3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2  (Agent 2 V18-F2)
--
-- SUPERSEDES (do not apply):
--   docs/sql-candidates/YES_REQUIRED_voc_feedback_admin_reply_v16.sql
--   SHA256 8878a263aeede87af3274a425231d4c0c8c861f71239e75cd7fab68e69830c2a
--
-- Ownership: Agent 3 Core receive/reply RPC + Platform; Agent 2 APP history DTO already parses admin_reply_*.
-- Email transport remains OFF. In-app notification uses shared outbox (suppressed) after durable commit.
-- Prerequisite: F1 company_id alignment already LIVE on Production (uses _app_resolve_customer_tenant_for_auth).

BEGIN;

-- Idempotent with V18-F2 (same columns / defaults).
ALTER TABLE public.voc_feedback_submissions
  ADD COLUMN IF NOT EXISTS admin_reply_text text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_replied_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_replied_by uuid;

CREATE OR REPLACE FUNCTION public._voc273_build_feedback_row(
  p_id uuid,
  p_include_customer boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_f public.voc_feedback_submissions;
  v_company public.companies;
  v_customer_status text;
BEGIN
  SELECT * INTO v_f FROM public.voc_feedback_submissions WHERE id = p_id;
  IF v_f.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_company FROM public.companies WHERE id = v_f.company_id;

  -- Keep customer_status on existing VocCustomerStatus enum (received/under_review/planned/implemented).
  v_customer_status := public._voc273_customer_status(v_f.workflow_status);

  RETURN jsonb_build_object(
    'id', v_f.id,
    'feedback_type', v_f.feedback_type,
    'title', v_f.title,
    'description', v_f.description,
    'priority', v_f.priority,
    'wants_response', v_f.wants_response,
    'workflow_status', v_f.workflow_status,
    'customer_status', v_customer_status,
    'assigned_to', v_f.assigned_to,
    'linked_phase', v_f.linked_phase,
    'page_url', v_f.page_url,
    'browser_info', v_f.browser_info,
    'device_type', v_f.device_type,
    'attachment_url', v_f.attachment_url,
    'company_id', v_f.company_id,
    'customer', coalesce(v_company.name, 'Customer'),
    'submitted_at', v_f.created_at,
    'created_at', v_f.created_at,
    'admin_reply_text', coalesce(v_f.admin_reply_text, ''),
    'admin_replied_at', v_f.admin_replied_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_voc_feedback_action(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_action text;
  v_id uuid;
  v_status text;
  v_summary text;
  v_event_type text;
  v_target_id uuid;
  v_reply text;
  v_wants boolean;
  v_existing text;
BEGIN
  PERFORM public._voc273_require_platform_admin();

  v_action := p_payload->>'action';
  v_id := nullif(p_payload->>'feedback_id', '')::uuid;

  CASE v_action
    WHEN 'assign' THEN
      UPDATE public.voc_feedback_submissions SET
        assigned_to = coalesce(p_payload->>'assigned_to', assigned_to),
        workflow_status = CASE WHEN workflow_status = 'new' THEN 'under_review' ELSE workflow_status END,
        updated_at = now()
      WHERE id = v_id;
      v_event_type := 'feedback_assigned';
      v_summary := 'Feedback assigned to ' || coalesce(p_payload->>'assigned_to', 'team');

    WHEN 'update_status' THEN
      v_status := coalesce(p_payload->>'workflow_status', 'under_review');
      UPDATE public.voc_feedback_submissions SET
        workflow_status = v_status, updated_at = now()
      WHERE id = v_id;
      v_event_type := 'status_changed';
      v_summary := 'Status changed to ' || v_status;

    WHEN 'link_phase' THEN
      UPDATE public.voc_feedback_submissions SET
        linked_phase = coalesce(p_payload->>'linked_phase', linked_phase),
        workflow_status = CASE WHEN workflow_status = 'new' THEN 'planned' ELSE workflow_status END,
        updated_at = now()
      WHERE id = v_id;
      v_event_type := 'feedback_linked_roadmap';
      v_summary := 'Feedback linked to phase ' || coalesce(p_payload->>'linked_phase', '');

    WHEN 'reply_customer' THEN
      IF v_id IS NULL THEN
        RAISE EXCEPTION 'feedback_id required';
      END IF;
      SELECT wants_response, coalesce(admin_reply_text, '')
        INTO v_wants, v_existing
      FROM public.voc_feedback_submissions
      WHERE id = v_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'feedback not found';
      END IF;
      IF coalesce(v_wants, false) = false THEN
        RAISE EXCEPTION 'customer did not request a response';
      END IF;
      v_reply := left(trim(coalesce(p_payload->>'reply_text', '')), 8000);
      IF v_reply = '' THEN
        RAISE EXCEPTION 'reply_text required';
      END IF;
      -- Idempotent: same body replay returns existing row without duplicate audit spam.
      IF v_existing = v_reply AND v_existing <> '' THEN
        v_event_type := 'admin_reply_idempotent';
        v_summary := 'Admin reply already recorded (idempotent)';
      ELSE
        UPDATE public.voc_feedback_submissions SET
          admin_reply_text = v_reply,
          admin_replied_at = now(),
          admin_replied_by = auth.uid(),
          workflow_status = CASE
            WHEN workflow_status IN ('new', 'under_review') THEN 'released'
            ELSE workflow_status
          END,
          updated_at = now()
        WHERE id = v_id;
        v_event_type := 'admin_replied';
        v_summary := 'Admin reply recorded for customer-visible history';
      END IF;

    WHEN 'notify_customer' THEN
      v_event_type := 'customer_notified';
      v_summary := coalesce(p_payload->>'summary', 'Customer notified about feedback update');

    WHEN 'merge_duplicates' THEN
      v_target_id := (p_payload->>'target_id')::uuid;
      UPDATE public.voc_feedback_submissions SET
        merged_into_id = v_target_id, workflow_status = 'closed', updated_at = now()
      WHERE id = v_id;
      v_event_type := 'feedback_merged';
      v_summary := 'Feedback merged into related item';

    ELSE
      RAISE EXCEPTION 'Unknown action: %', v_action;
  END CASE;

  PERFORM public._voc273_log_audit(v_id, v_event_type, v_summary, p_payload);
  RETURN public._voc273_build_feedback_row(v_id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_voc_feedback_action(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_voc_feedback_action(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public._voc273_build_feedback_row(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._voc273_build_feedback_row(uuid, boolean) TO authenticated;

COMMIT;

-- Preflight:
--   F1 submit uses _app_resolve_customer_tenant_for_auth (already LIVE)
--   Prefer apply V18-F2 first if columns missing; this file is idempotent for columns
--   Skip CREATE OR REPLACE if Production body already matches reply_customer + admin_reply fields
-- Postflight:
--   Platform action reply_customer stores text; get_customer_voc_feedback_history returns admin_reply_*
--   Email still OFF
-- Rollback:
--   Restore prior record_voc_feedback_action / _voc273_build_feedback_row bodies; columns may remain
