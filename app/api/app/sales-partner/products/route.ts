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
import { readSalesPartnerLicenseSnapshotsForOrganization } from "@/lib/commercial-billing-sales/read-license-snapshot-server";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license";
import { loadAppCommerceCatalog } from "@/lib/app-commerce/load-catalog";
import { SALES_PARTNER_COMMERCIAL_PRODUCT_KEY } from "@/lib/sales-partner-commercial-product/constants";

/**
 * Tenant Sales Partner product catalog for APP admin.
 * Reads present Core when available; writes fail-closed until Agent 1 activates.
 * Does not invent prices or product cards.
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

    const organizationId = access.context.organization_id;

    let licenseActive = false;
    let licenseLevelKey: string | null = null;
    let maxActiveSellers: number | null = null;

    if (organizationId) {
      const license = await readSalesPartnerLicenseSnapshotsForOrganization(organizationId);
      if (license.ready) {
        const commercial = license.snapshots.find((s) => s.program.kind === "tenant_commercial");
        if (commercial) {
          const ops = resolveCommercialLicenseOperationalAccess(commercial);
          licenseActive = ops.mayOperateProgram;
          licenseLevelKey = commercial.licenseLevelKey;
          maxActiveSellers = commercial.maxActiveSellers;
        }
      }
    }

    let catalogRows: Array<{
      productKey: string;
      title: string;
      subtitle?: string | null;
      status?: "draft" | "active" | "unlisted" | "unavailable";
      offeredToSellers?: boolean;
      licenseLevelKey?: string | null;
      priceAvailable?: boolean;
      priceLabel?: string | null;
      maxActiveSellers?: number | null;
    }> | null = null;

    if (licenseActive) {
      const catalog = await loadAppCommerceCatalog({ supabase });
      const spProducts = catalog.products.filter(
        (p) => p.productKey === SALES_PARTNER_COMMERCIAL_PRODUCT_KEY || p.productKey.startsWith("sales_partner"),
      );
      if (spProducts.length > 0) {
        catalogRows = spProducts.map((p) => {
          const price = p.prices[0] ?? null;
          const priceAvailable = Boolean(price?.stripePriceId && price.amount > 0);
          return {
            productKey: p.productKey,
            title: p.title ?? p.productKey,
            subtitle: p.description,
            status:
              p.publicationStatus === "published"
                ? "active"
                : p.publicationStatus === "draft"
                  ? "draft"
                  : "unlisted",
            offeredToSellers: p.publicationStatus === "published",
            licenseLevelKey,
            priceAvailable,
            priceLabel:
              priceAvailable && price
                ? `${price.amount} ${price.currency}/${price.interval}`
                : null,
            maxActiveSellers,
          };
        });
      }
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
