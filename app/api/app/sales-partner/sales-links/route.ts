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
  buildMerchantCicShareBundle,
  mapMerchantSalesLinkList,
  validateMerchantSalesLinkDraft,
} from "@/lib/sales-partner-commercial-product/merchant-sales-links";
import {
  OPERATIONAL_REGISTER_PERSISTENCE,
  listOperationalCollections,
  listPublishedOperationalProducts,
} from "@/lib/commerce-integration-center/operational-register";
import {
  buildCicCollectionShareLink,
  buildCicGeneralStoreReferralLink,
  buildCicProductShareLink,
} from "@/lib/commerce-integration-center/seller-collections";

/**
 * Merchant sales links — destination = merchant website/store.
 * Never returns CSP catalog or Aipify subscription SKU links.
 * When Core writers are off, still expose CIC share path shapes + operational collections.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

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

    const programId = commercial.snapshot.program.programId;
    const url = new URL(request.url);
    // Core-issued referral only — never invent placeholder tokens such as "pending".
    const referralToken = url.searchParams.get("referralToken")?.trim() || null;
    const sellerMembershipId = url.searchParams.get("sellerMembershipId")?.trim() || user.id;
    const collections = listOperationalCollections(organizationId, programId);
    const published = listPublishedOperationalProducts({ organizationId, programId });
    const shareTemplates = referralToken
      ? {
          general: buildCicGeneralStoreReferralLink({ sellerMembershipId, referralToken }),
          products: published.slice(0, 20).map((p) =>
            buildCicProductShareLink({
              sellerMembershipId,
              referralToken,
              productId: p.id,
            }),
          ),
          collections: collections.map((c) =>
            buildCicCollectionShareLink({
              sellerMembershipId,
              referralToken,
              collectionId: c.collectionId,
            }),
          ),
          merchantBundleExample: buildMerchantCicShareBundle({
            referralToken,
            sellerMembershipId,
            destinationUrl: "https://store.example/",
            productId: published[0]?.id ?? null,
            collectionId: collections[0]?.collectionId ?? null,
            productPath: (() => {
              const href = published[0]?.draft.salesPageUrl;
              if (!href) return "";
              try {
                return new URL(href).pathname;
              } catch {
                return "";
              }
            })(),
          }),
        }
      : null;

    const { data, error } = await supabase.rpc("list_sales_partner_merchant_sales_links", {
      p_program_key: "tenant_commercial",
    });
    if (error) {
      return NextResponse.json(
        {
          error: "sales_links_unavailable",
          ok: false,
          writes_activated: MERCHANT_SALES_LINK_WRITES_ACTIVATED,
          notice: "sales_links_unavailable",
        },
        { status: 503 },
      );
    }

    const payload = (data ?? {}) as { ok?: boolean; links?: unknown[]; program_id?: string };
    if (payload.ok !== true) {
      return NextResponse.json(
        {
          ok: false,
          writes_activated: MERCHANT_SALES_LINK_WRITES_ACTIVATED,
          notice: "sales_links_unavailable",
        },
        { status: 503 },
      );
    }
    const links = mapMerchantSalesLinkList(payload.links);
    return NextResponse.json({
      ok: true,
      program_id: payload.program_id ?? programId,
      links,
      empty_verified: links.length === 0,
      writes_activated: MERCHANT_SALES_LINK_WRITES_ACTIVATED,
      notice: MERCHANT_SALES_LINK_WRITES_ACTIVATED ? null : "sales_link_writer_not_activated",
      shareTemplates,
      collections,
      publishedProductCount: published.length,
      persistence: OPERATIONAL_REGISTER_PERSISTENCE,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sales_links_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "sales_links_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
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
    const linkKindRaw =
      typeof body?.linkKind === "string" ? body.linkKind.trim().toLowerCase() : "general_store_referral";
    const linkKind =
      linkKindRaw === "product" || linkKindRaw === "collection" || linkKindRaw === "general_store_referral"
        ? linkKindRaw
        : "general_store_referral";
    const productId =
      typeof body?.productId === "string" && body.productId.trim() ? body.productId.trim() : null;
    const collectionId =
      typeof body?.collectionId === "string" && body.collectionId.trim()
        ? body.collectionId.trim()
        : null;

    const { data, error } = await supabase.rpc("upsert_sales_partner_merchant_sales_link_v2", {
      p_program_key: "tenant_commercial",
      p_label: validated.value.label,
      p_destination_url: validated.value.destinationUrl,
      p_destination_path: validated.value.destinationPath,
      p_seller_membership_id: sellerMembershipId,
      p_link_kind: linkKind,
      p_product_id: productId,
      p_collection_id: collectionId,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      return NextResponse.json({ saved: false, persisted: false, error: "sales_links_write_failed" }, { status: 500 });
    }

    const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; link?: unknown; reason?: string };
    return NextResponse.json({
      saved: payload.ok === true && payload.persisted === true,
      persisted: payload.persisted === true,
      link: payload.link ?? null,
      notice: payload.reason ?? null,
      linkKind,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sales_links_write_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "sales_links_write_failed", access_state, saved: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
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
    const linkId = typeof body?.linkId === "string" ? body.linkId.trim() : "";
    const confirmation = body?.confirmation === true;
    if (!linkId || !confirmation) {
      return NextResponse.json(
        { saved: false, persisted: false, error: "confirmation_required" },
        { status: 400 },
      );
    }

    if (!MERCHANT_SALES_LINK_WRITES_ACTIVATED) {
      return NextResponse.json({
        saved: false,
        persisted: false,
        notice: "sales_link_writer_not_activated",
      });
    }

    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : `sales-link-revoke:${linkId}:${Date.now()}`;

    const { data, error } = await supabase.rpc("revoke_sales_partner_merchant_sales_link", {
      p_link_id: linkId,
      p_confirmation: true,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      return NextResponse.json({ saved: false, persisted: false, error: "sales_links_revoke_failed" }, { status: 500 });
    }

    const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; reason?: string; link?: unknown };
    return NextResponse.json({
      saved: payload.ok === true && payload.persisted === true,
      persisted: payload.persisted === true,
      link: payload.link ?? null,
      notice: payload.reason ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sales_links_revoke_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "sales_links_revoke_failed", access_state, saved: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
