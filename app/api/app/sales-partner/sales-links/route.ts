import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import {
  MERCHANT_SALES_LINK_WRITES_ACTIVATED,
  validateMerchantSalesLinkDraft,
} from "@/lib/sales-partner-commercial-product/merchant-sales-links";

/**
 * Merchant sales links — destination = merchant website/store.
 * Never returns CSP catalog or Aipify subscription SKU links.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json({ error: "organization_required" }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json({ error: "commercial_license_required" }, { status: 403 });
    }

    return NextResponse.json({
      ok: true,
      program_id: commercial.snapshot.program.programId,
      links: [],
      empty_verified: true,
      writes_activated: MERCHANT_SALES_LINK_WRITES_ACTIVATED,
      notice: "sales_links_core_pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sales_links_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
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
    const validated = validateMerchantSalesLinkDraft({
      label: typeof body?.label === "string" ? body.label : "",
      destinationUrl: typeof body?.destinationUrl === "string" ? body.destinationUrl : "",
      destinationPath: typeof body?.destinationPath === "string" ? body.destinationPath : "",
    });
    if (!validated.ok) {
      return NextResponse.json(
        { saved: false, issues: validated.issues, error: "validation_failed" },
        { status: 400 },
      );
    }

    if (!MERCHANT_SALES_LINK_WRITES_ACTIVATED) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        notice: "sales_link_writer_not_activated",
        draft: validated.value,
      });
    }

    return NextResponse.json({
      saved: false,
      persisted: false,
      notice: "sales_link_core_writer_pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sales_links_write_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, saved: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
