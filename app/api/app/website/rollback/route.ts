import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { rollbackWebsiteVersion } from "@/lib/website-cms/rollback";
import { createWebsiteRollbackIdempotencyKey } from "@/lib/website-cms/publish";

const headers = { "Cache-Control": "no-store" };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/**
 * POST { targetVersionId, expectedCurrentVersionId?, internalReason, confirmation, idempotencyKey? }
 * Rolls the live domain back to a prior published version. Publish history is
 * never deleted — the target version and the version being rolled back from
 * both remain in `customer_website_versions`.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", code: "unauthorized" }, { status: 401, headers });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId: access.context.organization_id ?? "unknown",
      kind: "write",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "rate_limited", code: "rate_limited", resetInSeconds: rate.resetInSeconds ?? 60 },
        { status: 429, headers },
      );
    }

    const body = record(await request.json().catch(() => null));
    const targetVersionId = typeof body.targetVersionId === "string" ? body.targetVersionId : "";
    if (!targetVersionId) {
      return NextResponse.json(
        { error: "invalid_input", code: "invalid_input" },
        { status: 400, headers },
      );
    }
    if (body.confirmation !== true) {
      return NextResponse.json(
        { error: "confirmation_required", code: "confirmation_required" },
        { status: 400, headers },
      );
    }
    const internalReason =
      typeof body.internalReason === "string" && body.internalReason.trim() ? body.internalReason.trim() : "";
    if (!internalReason) {
      return NextResponse.json(
        { error: "invalid_internal_reason", code: "invalid_internal_reason" },
        { status: 400, headers },
      );
    }
    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey
        ? body.idempotencyKey
        : createWebsiteRollbackIdempotencyKey();

    const result = await rollbackWebsiteVersion(supabase, {
      targetVersionId,
      expectedCurrentVersionId:
        typeof body.expectedCurrentVersionId === "string" ? body.expectedCurrentVersionId : null,
      internalReason,
      confirmation: true,
      idempotencyKey,
    });

    if (!result.ok) {
      const mapped = mapKompisOperatorRpcError(result.errorCode);
      return NextResponse.json(
        { error: result.errorCode, code: result.errorCode },
        { status: mapped.status === 500 ? 409 : mapped.status, headers },
      );
    }

    return NextResponse.json({ rollback: result }, { headers });
  } catch {
    return NextResponse.json(
      { error: "unknown", code: "unknown" },
      { status: 500, headers },
    );
  }
}
