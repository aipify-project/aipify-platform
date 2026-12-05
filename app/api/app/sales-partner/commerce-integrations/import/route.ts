import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import {
  getCicAdapter,
  planProductImport,
  type CicProviderId,
  CIC_PROVIDER_IDS,
} from "@/lib/commerce-integration-center";
import {
  OPERATIONAL_REGISTER_PERSISTENCE,
  upsertOperationalProduct,
} from "@/lib/commerce-integration-center/operational-register";
import { PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/product-commission-register";
import { draftToUpsertRpcArgs } from "@/lib/sales-partner-commercial-product/product-commission-core";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "@/lib/commerce-integration-center/live-oauth-vault-gate";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Import selected catalog items as drafts only — never auto-publish.
 * Mock adapter catalogs are labeled; not written as live Core products.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json(
        { ok: false, error: "organization_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { ok: false, error: "commercial_license_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const providerId = typeof body?.providerId === "string" ? body.providerId : "";
    if (!(CIC_PROVIDER_IDS as readonly string[]).includes(providerId)) {
      return NextResponse.json(
        { ok: false, error: "provider_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const adapter = getCicAdapter(providerId as CicProviderId);
    if (!adapter) {
      return NextResponse.json(
        { ok: false, error: "adapter_unavailable" },
        { status: 400, headers: NO_STORE },
      );
    }

    const mode = body?.mode === "live" ? "live" : "mock";
    if (mode === "live" && !CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        {
          ok: false,
          error: "live_import_requires_owner_yes_and_credentials",
          liveOAuth: false,
        },
        { status: 403, headers: NO_STORE },
      );
    }
    if (mode === "live" && CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      // Live catalog import requires a vault-backed connection health PASS first.
      // Without a verified connection_id, refuse — never invent credentials or mock as live.
      const connectionId =
        typeof body?.connectionId === "string" ? body.connectionId.trim() : "";
      if (!connectionId) {
        return NextResponse.json(
          {
            ok: false,
            error: "live_import_requires_verified_connection",
            liveOAuth: true,
          },
          { status: 403, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: "live_catalog_fetch_pending_adapter_credential_bind",
          liveOAuth: true,
          connection_id: connectionId,
          hint: "Authorize + health PASS first; live listProducts binds vault credentials next.",
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const selectedIds = Array.isArray(body?.selectedExternalIds)
      ? body!.selectedExternalIds.filter((x): x is string => typeof x === "string")
      : [];

    const page = await adapter.listProducts({ cursor: null, mode: "mock" });
    const selected = page.items.filter((item) =>
      selectedIds.includes(`${item.externalProductId}:${item.externalVariantId}`),
    );

    const programId = commercial.snapshot.program.programId;
    const imported = [];
    const coreOn = PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED;
    for (const candidate of selected) {
      const decision = planProductImport({
        connectionId: `operational:${providerId}`,
        providerId: providerId as CicProviderId,
        candidate,
        existing: null,
        preserveLocalOverrides: true,
      });
      if (decision.action !== "insert" && decision.action !== "update_source") continue;
      const product = decision.product;
      const draft = {
        productName: product.title,
        referencePriceMajor: product.priceMinor / 100,
        currency: product.currency,
        mode: "percent" as const,
        fixedAmountMajor: null,
        percentRate: null,
        earningTrigger: "first_confirmed_payment" as const,
        providerNamespace: providerId,
        externalProductId: product.externalProductId,
        externalVariantId: product.externalVariantId,
        salesPageUrl: null,
        shortDescription: product.description,
        imageUrl: product.imageUrl,
        approvalDelayDays: null,
        manualApprovalRequired: true,
        isSubscriptionProduct: false,
        publicationStatus: "draft" as const,
        excludeFromGeneralFallback: false,
      };

      if (coreOn) {
        const { data, error } = await supabase.rpc(
          "upsert_sales_partner_merchant_product",
          draftToUpsertRpcArgs({
            draft,
            idempotencyKey: `import:${providerId}:${product.externalProductId}:${product.externalVariantId}:${crypto.randomUUID()}`,
            sourceConnectionId: `operational:${providerId}`,
            sourceProviderId: providerId,
          }),
        );
        if (error) {
          return NextResponse.json(
            { ok: false, error: error.message, writesActivated: true },
            { status: 500, headers: NO_STORE },
          );
        }
        const payload = (data ?? {}) as {
          ok?: boolean;
          persisted?: boolean;
          auto_published?: boolean;
          product?: { id?: string; publication_status?: string };
        };
        if (!payload.ok || !payload.product?.id) continue;
        imported.push({
          id: payload.product.id,
          publicationStatus: "draft" as const,
          autoPublished: payload.auto_published === true,
          evidence: page.evidence,
        });
        continue;
      }

      const row = upsertOperationalProduct({
        organizationId,
        programId,
        draft,
        mappingStatus: product.externalVariantId ? "mapped_variant" : "mapped_product",
        sourceProviderId: providerId,
        sourceConnectionId: `operational:${providerId}`,
      });
      imported.push({
        id: row.id,
        publicationStatus: "draft" as const,
        evidence: page.evidence,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        importedCount: imported.length,
        imported,
        autoPublished: false,
        evidence: page.evidence,
        writesActivated: coreOn,
        persistence: coreOn
          ? "sales_partner_merchant_products"
          : OPERATIONAL_REGISTER_PERSISTENCE,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[commerce-integrations/import]", error);
    return NextResponse.json(
      { ok: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
