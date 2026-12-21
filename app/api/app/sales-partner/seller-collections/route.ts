import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { MERCHANT_SALES_LINK_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/merchant-sales-links";
import {
  buildCicCollectionShareLink,
  buildCicGeneralStoreReferralLink,
  buildCicProductShareLink,
  validateCicSellerCollection,
} from "@/lib/commerce-integration-center/seller-collections";
import {
  OPERATIONAL_REGISTER_PERSISTENCE,
  getOperationalCollection,
  listOperationalCollections,
  listPublishedOperationalProducts,
  upsertOperationalCollection,
} from "@/lib/commerce-integration-center/operational-register";
import { randomUUID } from "node:crypto";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const CORE_PERSISTENCE = "sales_partner_merchant_seller_collections" as const;

/**
 * Seller curated collections + share link builders.
 * When MERCHANT_SALES_LINK_WRITES_ACTIVATED: Core list/upsert/resolve.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }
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
      return NextResponse.json({ ok: false, error: "organization_required" }, { status: 403, headers: NO_STORE });
    }
    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    const programId = commercial.ready ? commercial.snapshot.program.programId : "unknown";

    const url = new URL(request.url);
    const collectionId = url.searchParams.get("collectionId");
    const shareToken = url.searchParams.get("shareToken");
    const resolve = url.searchParams.get("resolve") === "1";

    if (MERCHANT_SALES_LINK_WRITES_ACTIVATED && resolve && (shareToken || collectionId)) {
      const { data, error } = await supabase.rpc("resolve_sales_partner_seller_collection", {
        p_share_token: shareToken,
        p_collection_id: collectionId,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, error: "seller_collections_unavailable", writesActivated: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as Record<string, unknown>;
      return NextResponse.json(
        {
          ok: payload.ok === true,
          ...payload,
          writesActivated: true,
          persistence: CORE_PERSISTENCE,
        },
        { status: payload.ok === true ? 200 : 404, headers: NO_STORE },
      );
    }

    if (MERCHANT_SALES_LINK_WRITES_ACTIVATED) {
      const sellerMembershipId = url.searchParams.get("sellerMembershipId");
      const { data, error } = await supabase.rpc("list_sales_partner_seller_collections", {
        p_program_key: "tenant_commercial",
        p_seller_membership_id: sellerMembershipId,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, error: "seller_collections_unavailable", writesActivated: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; collections?: unknown[] };
      if (collectionId) {
        const collections = Array.isArray(payload.collections) ? payload.collections : [];
        const collection = collections.find(
          (c) => typeof c === "object" && c && (c as { id?: string }).id === collectionId,
        );
        if (!collection) {
          return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
        }
        return NextResponse.json(
          {
            ok: true,
            collection,
            writesActivated: true,
            persistence: CORE_PERSISTENCE,
          },
          { status: 200, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          ok: payload.ok === true,
          collections: Array.isArray(payload.collections) ? payload.collections : [],
          writesActivated: true,
          persistence: CORE_PERSISTENCE,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (collectionId) {
      const collection = getOperationalCollection(organizationId, collectionId);
      if (!collection || collection.programId !== programId) {
        return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
      }
      const published = listPublishedOperationalProducts({ organizationId, programId });
      const products = collection.items
        .map((item) => published.find((p) => p.id === item.productId))
        .filter(Boolean)
        .map((p) => ({
          id: p!.id,
          name: p!.draft.productName,
          imageUrl: p!.draft.imageUrl,
          salesPageUrl: p!.draft.salesPageUrl,
        }));
      return NextResponse.json(
        {
          ok: true,
          collection,
          products,
          writesActivated: false,
          persistence: OPERATIONAL_REGISTER_PERSISTENCE,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        collections: listOperationalCollections(organizationId, programId),
        publishedProducts: listPublishedOperationalProducts({ organizationId, programId }).map(
          (p) => ({
            id: p.id,
            name: p.draft.productName,
            imageUrl: p.draft.imageUrl,
          }),
        ),
        writesActivated: false,
        persistence: OPERATIONAL_REGISTER_PERSISTENCE,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[seller-collections]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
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
      return NextResponse.json({ ok: false, error: "organization_required" }, { status: 403, headers: NO_STORE });
    }
    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { ok: false, error: "commercial_license_required" },
        { status: 403, headers: NO_STORE },
      );
    }
    const programId = commercial.snapshot.program.programId;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400, headers: NO_STORE });
    }

    if (body.action === "share_links") {
      const referralToken =
        typeof body.referralToken === "string" && body.referralToken.trim()
          ? body.referralToken.trim()
          : "pending";
      const sellerMembershipId =
        typeof body.sellerMembershipId === "string" ? body.sellerMembershipId : "seller";
      const productId = typeof body.productId === "string" ? body.productId : null;
      const collectionId = typeof body.collectionId === "string" ? body.collectionId : null;
      return NextResponse.json(
        {
          ok: true,
          links: {
            general: buildCicGeneralStoreReferralLink({ sellerMembershipId, referralToken }),
            product: productId
              ? buildCicProductShareLink({ sellerMembershipId, referralToken, productId })
              : null,
            collection: collectionId
              ? buildCicCollectionShareLink({
                  sellerMembershipId,
                  referralToken,
                  collectionId,
                })
              : null,
          },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const productIds = Array.isArray(body.productIds)
      ? body.productIds.filter((x): x is string => typeof x === "string")
      : [];

    if (MERCHANT_SALES_LINK_WRITES_ACTIVATED) {
      const sellerMembershipId =
        typeof body.sellerMembershipId === "string" && body.sellerMembershipId.trim()
          ? body.sellerMembershipId.trim()
          : null;
      if (!sellerMembershipId) {
        return NextResponse.json(
          { ok: false, error: "seller_membership_required" },
          { status: 400, headers: NO_STORE },
        );
      }
      const { data, error } = await supabase.rpc("upsert_sales_partner_seller_collection", {
        p_program_key: "tenant_commercial",
        p_collection_id: typeof body.collectionId === "string" ? body.collectionId : null,
        p_seller_membership_id: sellerMembershipId,
        p_title: typeof body.title === "string" ? body.title : "",
        p_product_ids: productIds,
        p_idempotency_key:
          typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
            ? body.idempotencyKey.trim()
            : `collection:${crypto.randomUUID()}`,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, error: "seller_collections_unavailable", writesActivated: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as {
        ok?: boolean;
        persisted?: boolean;
        reason?: string;
        collection?: Record<string, unknown>;
      };
      if (!payload.ok || !payload.persisted) {
        return NextResponse.json(
          {
            ok: false,
            error: payload.reason ?? "collection_upsert_failed",
            writesActivated: true,
          },
          { status: 400, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          ok: true,
          collection: payload.collection,
          persisted: true,
          writesActivated: true,
          persistence: CORE_PERSISTENCE,
          resolvesCuratedSelection: true,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const published = listPublishedOperationalProducts({ organizationId, programId });
    const items = productIds.map((productId) => {
      const row = published.find((p) => p.id === productId);
      return {
        productId,
        publicationStatus: row ? "published" : "draft",
      };
    });

    const validated = validateCicSellerCollection({
      collectionId:
        typeof body.collectionId === "string" && body.collectionId.trim()
          ? body.collectionId.trim()
          : randomUUID(),
      sellerMembershipId:
        typeof body.sellerMembershipId === "string" ? body.sellerMembershipId : user.id,
      tenantId: organizationId,
      programId,
      title: typeof body.title === "string" ? body.title : "",
      items,
      shareToken:
        typeof body.shareToken === "string" && body.shareToken.trim()
          ? body.shareToken.trim()
          : randomUUID().slice(0, 12),
    });
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, error: "validation_failed", issues: validated.issues },
        { status: 400, headers: NO_STORE },
      );
    }

    const saved = upsertOperationalCollection(organizationId, validated.collection);
    const share = buildCicCollectionShareLink({
      sellerMembershipId: saved.sellerMembershipId,
      referralToken: saved.shareToken ?? "pending",
      collectionId: saved.collectionId,
    });

    return NextResponse.json(
      {
        ok: true,
        collection: saved,
        share,
        writesActivated: false,
        persistence: OPERATIONAL_REGISTER_PERSISTENCE,
        resolvesCuratedSelection: true,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[seller-collections POST]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}
