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
  MERCHANT_CONVERSION_INGEST_ACTIVATED,
  validateMerchantConversionIngest,
} from "@/lib/sales-partner-commercial-product/merchant-conversion";

/**
 * Authenticated conversion ingest foundation — local fixture validation only.
 * Live merchant providers stay fail-closed (no fake order credit).
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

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
      return NextResponse.json({ accepted: false, error: "invalid_body" }, { status: 400 });
    }

    const validated = validateMerchantConversionIngest({
      provider: body.provider as never,
      providerEventId: typeof body.providerEventId === "string" ? body.providerEventId : "",
      providerOrderId: typeof body.providerOrderId === "string" ? body.providerOrderId : "",
      eventKind: body.eventKind as never,
      currency: typeof body.currency === "string" ? body.currency : "",
      netEligibleMajor:
        typeof body.netEligibleMajor === "number" ? body.netEligibleMajor : NaN,
      salesLinkToken: typeof body.salesLinkToken === "string" ? body.salesLinkToken : null,
      occurredAtIso: typeof body.occurredAtIso === "string" ? body.occurredAtIso : "",
    });

    if (!validated.ok) {
      return NextResponse.json(
        { accepted: false, issues: validated.issues, error: "validation_failed" },
        { status: 400 },
      );
    }

    if (
      !MERCHANT_CONVERSION_INGEST_ACTIVATED ||
      validated.value.provider !== "local_fixture"
    ) {
      return NextResponse.json({
        accepted: false,
        credited: false,
        idempotencyKey: validated.idempotencyKey,
        notice: "conversion_ingest_not_activated",
        event: validated.value,
      });
    }

    return NextResponse.json({
      accepted: false,
      credited: false,
      notice: "conversion_core_writer_pending",
      idempotencyKey: validated.idempotencyKey,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to ingest conversion";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "conversion_ingest_failed", access_state, accepted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
