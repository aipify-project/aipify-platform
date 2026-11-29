-- YES REQUIRED — Voice of the Customer submit bind fix (Production qbcqoixhrvhnuwphefvw / Staging auedugihkduoaikfusqe)
-- ROOT CAUSE: submit_voc_feedback stored _presence_tenant_for_auth() (organizations/customers.id)
-- into voc_feedback_submissions.company_id which FKs companies(id). IDs never overlap → every APP submit fails.
-- Also: EXECUTE was granted to anon/PUBLIC — revoke to authenticated only.
-- Do NOT apply without exact owner YES naming this file SHA256.

BEGIN;

-- Optional modern identity column (additive). Legacy company_id remains NOT NULL and resolved from customers.
ALTER TABLE public.voc_feedback_submissions
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS voc_feedback_submissions_organization_idx
  ON public.voc_feedback_submissions (organization_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.submit_voc_feedback(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_company_id uuid;
  v_id uuid;
  v_type text;
  v_priority text;
  v_title text;
  v_description text;
  v_page_url text;
  v_browser_info text;
  v_device_type text;
  v_idempotency text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;

  v_org_id := public._presence_tenant_for_auth();
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- Resolve companies.id from the APP organization/customer tenant id.
  SELECT c.company_id
  INTO v_company_id
  FROM public.customers c
  WHERE c.id = v_org_id
  LIMIT 1;

  IF v_company_id IS NULL THEN
    SELECT u.company_id
    INTO v_company_id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1;
  END IF;

  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- Fail closed if company row missing (never invent).
  IF NOT EXISTS (SELECT 1 FROM public.companies co WHERE co.id = v_company_id) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  v_type := coalesce(nullif(trim(p_payload->>'feedback_type'), ''), 'general_feedback');
  IF v_type NOT IN (
    'bug_report', 'improvement_suggestion', 'feature_request',
    'compliment', 'usability_issue', 'general_feedback'
  ) THEN
    RAISE EXCEPTION 'invalid_argument';
  END IF;

  v_priority := coalesce(nullif(trim(p_payload->>'priority'), ''), 'medium');
  IF v_priority NOT IN ('low', 'medium', 'high') THEN
    RAISE EXCEPTION 'invalid_argument';
  END IF;

  v_title := left(trim(coalesce(p_payload->>'title', '')), 200);
  IF v_title = '' THEN
    RAISE EXCEPTION 'empty_title';
  END IF;

  v_description := left(trim(coalesce(p_payload->>'description', '')), 8000);
  IF v_description = '' THEN
    RAISE EXCEPTION 'empty_description';
  END IF;

  -- Pathname only — strip query/hash; never store secrets/tokens.
  v_page_url := left(split_part(split_part(coalesce(p_payload->>'page_url', ''), '?', 1), '#', 1), 500);
  v_browser_info := left(coalesce(p_payload->>'browser_info', ''), 200);
  v_device_type := CASE
    WHEN coalesce(p_payload->>'device_type', '') IN ('mobile', 'desktop', 'tablet')
      THEN p_payload->>'device_type'
    ELSE ''
  END;
  v_idempotency := nullif(trim(coalesce(p_payload->>'idempotency_key', '')), '');

  IF v_idempotency IS NOT NULL THEN
    SELECT f.id
    INTO v_id
    FROM public.voc_feedback_submissions f
    WHERE f.user_id = auth.uid()
      AND f.organization_id = v_org_id
      AND f.title = v_title
      AND f.description = v_description
      AND f.created_at > now() - interval '10 minutes'
    ORDER BY f.created_at DESC
    LIMIT 1;
    IF v_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'ok', true,
        'id', v_id,
        'customer_status', 'received',
        'acknowledgement', true,
        'idempotent', true
      );
    END IF;
  END IF;

  INSERT INTO public.voc_feedback_submissions (
    company_id,
    organization_id,
    user_id,
    feedback_type,
    title,
    description,
    priority,
    wants_response,
    page_url,
    browser_info,
    device_type,
    attachment_url
  ) VALUES (
    v_company_id,
    v_org_id,
    auth.uid(),
    v_type,
    v_title,
    v_description,
    v_priority,
    coalesce((p_payload->>'wants_response')::boolean, false),
    v_page_url,
    v_browser_info,
    v_device_type,
    ''
  )
  RETURNING id INTO v_id;

  PERFORM public._voc273_log_audit(v_id, 'feedback_submitted', 'Customer feedback submitted');

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_id,
    'customer_status', 'received',
    'acknowledgement', true,
    'idempotent', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_voc_feedback(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_voc_feedback(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_voc_feedback(jsonb) TO authenticated;

COMMIT;
