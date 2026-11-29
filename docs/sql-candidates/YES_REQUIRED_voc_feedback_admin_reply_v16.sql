-- YES REQUIRED — Voice of the Customer admin reply text + customer-visible status (Production)
-- Target: qbcqoixhrvhnuwphefvw (name Staging separately if desired)
-- Status: NOT APPLIED · requires separate exact owner YES naming this file SHA256
--
-- Context: Production voc_feedback_submissions has workflow_status but NO reply text column.
-- Agent 2 owns V17-F1 company_id alignment (apply first / independently).
-- This candidate adds reply persistence only — does NOT enable email transport.
-- Does NOT create a parallel support ticket table.
-- In-app notification uses shared system email outbox (suppressed until separate YES).

BEGIN;

ALTER TABLE public.voc_feedback_submissions
  ADD COLUMN IF NOT EXISTS admin_reply_text text,
  ADD COLUMN IF NOT EXISTS admin_replied_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_replied_by uuid,
  ADD COLUMN IF NOT EXISTS customer_status text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'voc_feedback_submissions_customer_status_check'
  ) THEN
    ALTER TABLE public.voc_feedback_submissions
      ADD CONSTRAINT voc_feedback_submissions_customer_status_check
      CHECK (
        customer_status IS NULL
        OR customer_status IN (
          'received', 'under_review', 'planned', 'implemented', 'answered', 'closed'
        )
      );
  END IF;
END $$;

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

    WHEN 'admin_reply' THEN
      IF v_id IS NULL THEN
        RAISE EXCEPTION 'feedback_id required';
      END IF;
      SELECT wants_response INTO v_wants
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
      UPDATE public.voc_feedback_submissions SET
        admin_reply_text = v_reply,
        admin_replied_at = now(),
        admin_replied_by = auth.uid(),
        customer_status = 'answered',
        workflow_status = CASE
          WHEN workflow_status IN ('new', 'under_review') THEN 'implemented'
          ELSE workflow_status
        END,
        updated_at = now()
      WHERE id = v_id;
      v_event_type := 'admin_replied';
      v_summary := 'Admin reply recorded for customer-visible history';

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

COMMIT;

-- Preflight:
--   V17-F1 company_id alignment applied OR submit still blocked for unrelated reason
--   columns admin_reply_text / admin_replied_at absent
-- Postflight:
--   admin_reply action stores reply; get_customer_voc_feedback_history returns reply fields (follow-up if needed)
-- Rollback:
--   restore prior record_voc_feedback_action body; columns may remain (additive)
