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
  buildSalesPartnerProductAdminModel,
  isSalesPartnerTenantProductWritesActivated,
} from "@/lib/sales-partner-commercial-product/product-admin";

/**
 * Tenant Sales Partner product catalog for APP admin.
 * Reads present Core when available; writes fail-closed until Agent 1 activates.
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

    const built = buildSalesPartnerProductAdminModel({
      licenseActive: false,
      catalogRows: null,
    });

    // Do not expose internal layout taxonomy keys to the client UI contract.
    const { layout: _layout, ...model } = built;
    void _layout;

    // Client maps emptyReason internally; never expose activation flag names as UI copy.
    return NextResponse.json({
      found: model.catalogFound,
      model: {
        route: model.route,
        catalogFound: model.catalogFound,
        rows: model.rows,
        emptyReason: model.emptyReason,
      },
      canPersist: isSalesPartnerTenantProductWritesActivated(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load products";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/products GET]", message);
    return NextResponse.json(
      { error: message, access_state, found: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function PATCH() {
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

    if (!isSalesPartnerTenantProductWritesActivated()) {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          notice: "product_writer_not_activated",
        },
        { status: 423 },
      );
    }

    return NextResponse.json(
      { ok: false, persisted: false, notice: "product_writer_not_activated" },
      { status: 423 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update products";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/products PATCH]", message);
    return NextResponse.json(
      { error: message, access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
