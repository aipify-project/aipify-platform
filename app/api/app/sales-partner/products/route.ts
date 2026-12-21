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
import {
  buildSalesPartnerProductAdminModel,
  isSalesPartnerTenantProductWritesActivated,
} from "@/lib/sales-partner-commercial-product/product-admin";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { loadTenantCommercialProductCatalog } from "@/lib/sales-partner-commercial-product/tenant-product-catalog";

/**
 * Tenant Sales Partner product catalog for APP admin.
 *
 * Shows the business's own offerings for sellers — NEVER Aipify Product Center
 * subscription SKUs (Sales Partner Starter/Growth/…) the company purchased.
 * Writes fail-closed until Agent 1 activates tenant product writers.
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

    let licenseActive = false;
    let programId: string | null = null;

    if (organizationId) {
      const commercial = await readTenantCommercialLicenseForOwner(organizationId);
      if (commercial.ready && commercial.mayOperate) {
        licenseActive = true;
        programId = commercial.snapshot.program.programId;
      }
    }

    let catalogRows: Array<{
      productKey: string;
      title: string;
      subtitle?: string | null;
      status?: "draft" | "active" | "unlisted" | "unavailable";
      offeredToSellers?: boolean;
      priceAvailable?: boolean;
      priceLabel?: string | null;
    }> | null = null;
    let catalogNotice: string | null = null;

    if (licenseActive && organizationId) {
      const tenantCatalog = await loadTenantCommercialProductCatalog({
        organizationId,
        programId,
      });
      catalogNotice = tenantCatalog.notice;
      catalogRows = tenantCatalog.rows.map((row) => ({
        productKey: row.productKey,
        title: row.title,
        subtitle: row.subtitle,
        status: row.status,
        offeredToSellers: row.offeredToSellers,
        priceAvailable: row.priceAvailable,
        priceLabel: row.priceLabel,
      }));
    }

    const built = buildSalesPartnerProductAdminModel({
      licenseActive,
      catalogRows,
    });

    const { layout: _layout, ...model } = built;
    void _layout;

    return NextResponse.json({
      found: model.catalogFound,
      model: {
        route: model.route,
        catalogFound: model.catalogFound,
        rows: model.rows,
        emptyReason: model.emptyReason,
      },
      catalog_source: "tenant_commercial",
      catalog_notice: catalogNotice,
      canPersist: isSalesPartnerTenantProductWritesActivated(),
      /** Explicit: Aipify subscription SKUs are not tenant offerings. */
      excludes_aipify_subscription_catalog: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load products";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/products GET]", message);
    return NextResponse.json(
      { error: "products_failed", access_state, found: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function PATCH() {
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
      { error: "product_update_failed", access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function POST() {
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

    // Create product requires Core tenant product writer — fail closed honestly.
    return NextResponse.json(
      {
        ok: false,
        persisted: false,
        notice: "product_writer_not_activated",
        message: "Create product opens when tenant product writing is authorized for your organization.",
      },
      { status: 423 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create product";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "product_create_failed", access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
