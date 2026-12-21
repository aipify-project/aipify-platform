import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeTermsLocale,
  parseSellerCommissionTermsDocument,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asUuid(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed : null;
}

function reasonStatus(reason: string): number {
  if (reason === "consent_required" || reason === "idempotency_required") return 400;
  if (reason === "stale_or_invalid_version" || reason === "terms_missing") return 409;
  if (reason === "program_not_found" || reason === "organization_required") return 404;
  return 400;
}

function isMissingRpc(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("could not find the function") ||
    m.includes("reaccept_seller_sales_partner_commission_terms") ||
    m.includes("schema cache") ||
    m.includes("does not exist")
  );
}

/**
 * Seller terms acceptance / reacceptance write.
 * Feature owner: CUSTOMER APP. Core RPC asserts active seller membership.
 * Consent must be explicit; version and locale must match the current published terms.
 * Program identity is resolved from Core — client program IDs are not trusted.
 * Auth-only APP gate: invited merchant sellers may not have an APP organization.
 * Core RPC still requires an active seller membership for auth.uid().
 * Does not use service role and does not bypass licensing or tenant isolation.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const companyId = asUuid(body?.company) ?? asUuid(body?.organizationId);
    const versionId = asUuid(body?.acceptedTermsVersionId);
    const versionNumber =
      typeof body?.acceptedTermsVersionNumber === "number" &&
      Number.isInteger(body.acceptedTermsVersionNumber)
        ? body.acceptedTermsVersionNumber
        : null;
    const locale =
      typeof body?.acceptedTermsLocale === "string"
        ? (normalizeTermsLocale(body.acceptedTermsLocale) ?? "")
        : "";
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    const termsAccepted = body?.termsAccepted === true;

    if (!companyId) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "company_required" },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!termsAccepted) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "consent_required" },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!versionId || versionNumber == null || versionNumber < 1 || !locale) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "stale_or_invalid_version" },
        { status: 409, headers: NO_STORE },
      );
    }
    if (!idempotencyKey) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "idempotency_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data: viewData, error: viewError } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getSellerAccess,
      {
        p_organization_id: companyId,
        p_program_id: null,
        p_locale: locale,
      },
    );
    if (viewError) {
      if (isMissingRpc(viewError.message)) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "seller_commission_terms_core_pending" },
          { status: 423, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: false, persisted: false, error: "reaccept_failed" },
        { status: 503, headers: NO_STORE },
      );
    }

    const view = (viewData ?? {}) as Record<string, unknown>;
    if (view.ok === false) {
      const reason = typeof view.reason === "string" ? view.reason : "program_not_found";
      return NextResponse.json(
        { ok: false, persisted: false, error: reason },
        { status: reasonStatus(reason), headers: NO_STORE },
      );
    }

    const programId = asUuid(view.program_id);
    const current = parseSellerCommissionTermsDocument(view.current);
    if (!programId || !current?.versionId || current.version == null) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "terms_missing" },
        { status: 409, headers: NO_STORE },
      );
    }
    if (current.versionId !== versionId || current.version !== versionNumber) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "stale_or_invalid_version" },
        { status: 409, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.reaccept, {
      p_organization_id: companyId,
      p_program_id: programId,
      p_terms_accepted: true,
      p_accepted_terms_version_id: versionId,
      p_accepted_terms_version_number: versionNumber,
      p_accepted_terms_locale: locale,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      if (isMissingRpc(error.message)) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "seller_commission_terms_core_pending" },
          { status: 423, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: false, persisted: false, error: "reaccept_failed" },
        { status: 503, headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    if (payload.ok !== true || payload.persisted !== true) {
      const reason = typeof payload.reason === "string" ? payload.reason : "accept_failed";
      return NextResponse.json(
        { ok: false, persisted: false, error: reason },
        { status: reasonStatus(reason), headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        persisted: true,
        acceptanceId: payload.acceptance_id ?? null,
        versionId: payload.version_id ?? versionId,
        versionNumber: payload.version_number ?? versionNumber,
        contentHash: payload.content_hash ?? null,
        acceptedAt: payload.accepted_at ?? null,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "reaccept_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { ok: false, persisted: false, error: "reaccept_failed", access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
