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

    if (!MERCHANT_SALES_LINK_WRITES_ACTIVATED) {
      return NextResponse.json({
        ok: true,
        program_id: commercial.snapshot.program.programId,
        links: [],
        empty_verified: true,
        writes_activated: false,
        notice: "sales_links_core_pending",
      });
    }

    const { data, error } = await supabase.rpc("list_sales_partner_merchant_sales_links", {
      p_program_key: "tenant_commercial",
    });
    if (error) {
      return NextResponse.json(
        { error: error.message, ok: false, writes_activated: true },
        { status: 500 },
      );
    }

    const payload = (data ?? {}) as { ok?: boolean; links?: unknown[]; program_id?: string };
    return NextResponse.json({
      ok: payload.ok === true,
      program_id: payload.program_id ?? commercial.snapshot.program.programId,
      links: Array.isArray(payload.links) ? payload.links : [],
      empty_verified: true,
      writes_activated: true,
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

    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : `sales-link:${Date.now()}`;
    const sellerMembershipId =
      typeof body?.sellerMembershipId === "string" && body.sellerMembershipId.trim()
        ? body.sellerMembershipId.trim()
        : null;

    const { data, error } = await supabase.rpc("upsert_sales_partner_merchant_sales_link", {
      p_program_key: "tenant_commercial",
      p_label: validated.value.label,
      p_destination_url: validated.value.destinationUrl,
      p_destination_path: validated.value.destinationPath,
      p_seller_membership_id: sellerMembershipId,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      return NextResponse.json({ saved: false, persisted: false, error: error.message }, { status: 500 });
    }

    const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; link?: unknown; reason?: string };
    return NextResponse.json({
      saved: payload.ok === true && payload.persisted === true,
      persisted: payload.persisted === true,
      link: payload.link ?? null,
      notice: payload.reason ?? null,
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
