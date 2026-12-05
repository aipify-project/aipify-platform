import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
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

/**
 * Seller curated collections + share link builders.
 * Resolves only authorized published products in tenant/program.
 */
export async function GET(request: Request) {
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
