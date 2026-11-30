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
  PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
  validateProductCommissionDraft,
} from "@/lib/sales-partner-commercial-product/product-commission-register";

/**
 * Product commission register — fail-closed until Core writers are YES-applied.
 * Never returns fabricated product rows or fake persisted=true.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    return NextResponse.json({
      rows: [],
      writesActivated: PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
      coreReady: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load product commissions";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      return NextResponse.json({ persisted: false, error: "invalid_body" }, { status: 400 });
    }

    const validated = validateProductCommissionDraft({
      productName: typeof body.productName === "string" ? body.productName : "",
      referencePriceMajor:
        typeof body.referencePriceMajor === "number" ? body.referencePriceMajor : null,
      currency: typeof body.currency === "string" ? body.currency : "NOK",
      mode: body.mode === "percent" ? "percent" : "fixed",
      fixedAmountMajor: typeof body.fixedAmountMajor === "number" ? body.fixedAmountMajor : null,
      percentRate: typeof body.percentRate === "number" ? body.percentRate : null,
      earningTrigger:
        body.earningTrigger === "second_distinct_paid_period" ||
        body.earningTrigger === "every_qualifying_payment"
          ? body.earningTrigger
          : "first_confirmed_payment",
      providerNamespace: typeof body.providerNamespace === "string" ? body.providerNamespace : null,
      externalProductId: typeof body.externalProductId === "string" ? body.externalProductId : null,
      externalVariantId: typeof body.externalVariantId === "string" ? body.externalVariantId : null,
      salesPageUrl: typeof body.salesPageUrl === "string" ? body.salesPageUrl : null,
      shortDescription: typeof body.shortDescription === "string" ? body.shortDescription : null,
      imageUrl: typeof body.imageUrl === "string" ? body.imageUrl : null,
      approvalDelayDays:
        typeof body.approvalDelayDays === "number" ? body.approvalDelayDays : null,
      manualApprovalRequired: body.manualApprovalRequired !== false,
      isSubscriptionProduct: body.isSubscriptionProduct === true,
      publicationStatus:
        body.publicationStatus === "published" ||
        body.publicationStatus === "archived" ||
        body.publicationStatus === "excluded"
          ? body.publicationStatus
          : "draft",
      excludeFromGeneralFallback: body.excludeFromGeneralFallback === true,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { persisted: false, error: "validation_failed", issues: validated.issues },
        { status: 400 },
      );
    }

    if (!PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED) {
      return NextResponse.json({
        persisted: false,
        writesActivated: false,
        mappingStatus: validated.mappingStatus,
      });
    }

    return NextResponse.json({
      persisted: false,
      writesActivated: true,
      error: "core_writer_pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save product commission";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { persisted: false, error: message, access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
