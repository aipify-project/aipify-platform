import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { SELLER_COMMISSION_TERMS_CORE_RPCS } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

const NO_STORE = { "Cache-Control": "no-store" } as const;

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
 * Seller reacceptance of a newly published company terms version.
 * Feature owner: CUSTOMER APP. Core RPC asserts membership and auth.uid().
 * Consent is never implied; stale versions fail closed.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "Unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const organizationId =
      typeof body?.organizationId === "string" ? body.organizationId.trim() : "";
    const programId = typeof body?.programId === "string" ? body.programId.trim() : "";
    const termsAccepted = body?.termsAccepted === true;
    const acceptedTermsVersionId =
      typeof body?.acceptedTermsVersionId === "string"
        ? body.acceptedTermsVersionId.trim()
        : "";
    const acceptedTermsVersionNumber =
      typeof body?.acceptedTermsVersionNumber === "number" &&
      Number.isInteger(body.acceptedTermsVersionNumber)
        ? body.acceptedTermsVersionNumber
        : null;
    const acceptedTermsLocale =
      typeof body?.acceptedTermsLocale === "string"
        ? body.acceptedTermsLocale.trim().toLowerCase()
        : "";
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";

    if (!organizationId || !programId) {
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
    if (
      !acceptedTermsVersionId ||
      acceptedTermsVersionNumber == null ||
      !acceptedTermsLocale
    ) {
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

    const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.reaccept, {
      p_organization_id: organizationId,
      p_program_id: programId,
      p_terms_accepted: true,
      p_accepted_terms_version_id: acceptedTermsVersionId,
      p_accepted_terms_version_number: acceptedTermsVersionNumber,
      p_accepted_terms_locale: acceptedTermsLocale,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      if (isMissingRpc(error.message)) {
        return NextResponse.json(
          {
            ok: false,
            persisted: false,
            error: "seller_commission_terms_core_pending",
          },
          { status: 423, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: false, persisted: false, error: error.message },
        { status: 503, headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      version_id?: string;
      version_number?: number;
    };
    if (!payload.ok) {
      const reason = payload.reason ?? "reaccept_failed";
      const status =
        reason === "stale_or_invalid_version" || reason === "terms_missing" ? 409 : 400;
      return NextResponse.json(
        { ok: false, persisted: false, error: reason },
        { status, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        persisted: payload.persisted === true,
        versionId: payload.version_id ?? acceptedTermsVersionId,
        versionNumber: payload.version_number ?? acceptedTermsVersionNumber,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "reaccept_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { ok: false, persisted: false, error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
