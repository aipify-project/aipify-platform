import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  evaluateRecruitmentTermsGate,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  validateSellerCommissionTermsDraft,
  type SellerCommissionTermsVersionSnapshot,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function mapVersion(raw: Record<string, unknown> | null | undefined): SellerCommissionTermsVersionSnapshot | null {
  if (!raw || typeof raw.version_id !== "string") return null;
  return {
    versionId: raw.version_id,
    versionNumber: typeof raw.version_number === "number" ? raw.version_number : 0,
    locale: typeof raw.locale === "string" ? raw.locale : "en",
    title: typeof raw.title === "string" ? raw.title : "",
    bodyHtmlSanitized:
      typeof raw.body_html_sanitized === "string" ? raw.body_html_sanitized : "",
    contentHash: typeof raw.content_hash === "string" ? raw.content_hash : "",
    status: raw.status === "published" ? "published" : "draft",
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : null,
    effectiveAt: typeof raw.effective_at === "string" ? raw.effective_at : null,
  };
}

/**
 * Company seller & commission terms workspace.
 * Feature owner: CUSTOMER APP — Agent 1 Core contract; Agent 7 admin UI.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      return NextResponse.json(
        {
          ok: true,
          writesActivated: false,
          publicationStatus: "missing",
          draft: null,
          published: null,
          history: [],
          recruitmentGate: { ok: false, reason: "terms_missing" },
          notice: "seller_commission_terms_writer_not_activated",
        },
        { headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getWorkspace,
      { p_program_key: "tenant_commercial" },
    );
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          writesActivated: true,
          error: error.message,
          notice: "seller_commission_terms_core_pending",
        },
        { status: 500, headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const published = mapVersion(
      payload.published && typeof payload.published === "object"
        ? (payload.published as Record<string, unknown>)
        : null,
    );
    const draft = mapVersion(
      payload.draft && typeof payload.draft === "object"
        ? (payload.draft as Record<string, unknown>)
        : null,
    );
    const gate = evaluateRecruitmentTermsGate({ published });

    const history = Array.isArray(payload.history)
      ? payload.history.map((row) => {
          const item = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
          return {
            versionId:
              typeof item.versionId === "string"
                ? item.versionId
                : typeof item.version_id === "string"
                  ? item.version_id
                  : null,
            versionNumber:
              typeof item.versionNumber === "number"
                ? item.versionNumber
                : typeof item.version_number === "number"
                  ? item.version_number
                  : null,
            locale: typeof item.locale === "string" ? item.locale : null,
            publishedAt:
              typeof item.publishedAt === "string"
                ? item.publishedAt
                : typeof item.published_at === "string"
                  ? item.published_at
                  : null,
            title: typeof item.title === "string" ? item.title : null,
          };
        })
      : [];

    return NextResponse.json(
      {
        ok: payload.ok === true,
        writesActivated: true,
        organizationId: payload.organization_id ?? null,
        programId: payload.program_id ?? null,
        documentId: payload.document_id ?? null,
        publicationStatus: payload.publication_status ?? "missing",
        draft,
        published,
        history,
        recruitmentGate: gate.ok
          ? { ok: true }
          : { ok: false, reason: gate.reason },
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "invalid_body" },
        { status: 400, headers: NO_STORE },
      );
    }

    const action = body.action === "publish" ? "publish" : "save_draft";

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          writesActivated: false,
          notice: "seller_commission_terms_writer_not_activated",
        },
        { headers: NO_STORE },
      );
    }

    if (action === "publish") {
      const idempotencyKey =
        typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : crypto.randomUUID();
      const locale =
        typeof body.locale === "string" && body.locale.trim()
          ? body.locale.trim().toLowerCase()
          : null;
      const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.publish, {
        p_idempotency_key: idempotencyKey,
        p_confirmation: body.confirmation === true,
        p_program_key: "tenant_commercial",
        p_locale: locale,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, persisted: false, error: error.message },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; reason?: string };
      return NextResponse.json(
        {
          ok: payload.ok === true,
          persisted: payload.persisted === true,
          reason: payload.reason ?? null,
          writesActivated: true,
        },
        { headers: NO_STORE },
      );
    }

    const validated = validateSellerCommissionTermsDraft({
      title: typeof body.title === "string" ? body.title : "",
      locale: typeof body.locale === "string" ? body.locale : "",
      bodyHtml: typeof body.bodyHtml === "string" ? body.bodyHtml : "",
      idempotencyKey:
        typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : crypto.randomUUID(),
    });
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "validation_failed", issues: validated.issues },
        { status: 400, headers: NO_STORE },
      );
    }

    // Authoritative trusted allowlist parser runs in APP/API first.
    // Only parser output is sent to Core; Core defense-in-depth re-sanitizes + hashes.
    // Direct client→RPC with dirty HTML cannot skip the APP parser on this path.
    const targetVersionNumber =
      typeof body.targetVersionNumber === "number" &&
      Number.isInteger(body.targetVersionNumber) &&
      body.targetVersionNumber >= 1
        ? body.targetVersionNumber
        : null;
    const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.saveDraft, {
      p_title: validated.value.title,
      p_locale: validated.value.locale,
      p_body_html: validated.value.bodyHtmlSanitized,
      p_idempotency_key: validated.value.idempotencyKey,
      p_program_key: "tenant_commercial",
      p_target_version_number: targetVersionNumber,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, persisted: false, error: error.message },
        { status: 500, headers: NO_STORE },
      );
    }
    const payload = (data ?? {}) as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      version_id?: string;
      version_number?: number;
      content_hash?: string;
      locale?: string;
    };
    return NextResponse.json(
      {
        ok: payload.ok === true,
        persisted: payload.persisted === true,
        reason: payload.reason ?? null,
        versionId: payload.version_id ?? null,
        versionNumber: payload.version_number ?? null,
        locale: payload.locale ?? validated.value.locale,
        contentHash: payload.content_hash ?? null,
        writesActivated: true,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
