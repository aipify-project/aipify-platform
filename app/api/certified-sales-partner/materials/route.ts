import { NextResponse } from "next/server";
import {
  buildCspPublicLinkPath,
  callCspRpc,
  failClosedJson,
} from "@/lib/certified-sales-partner";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";
import { requireApprovedCspOperationalApiAccess } from "@/lib/certified-sales-partner/seller-operational-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Published sales materials only (Core enforces publish gate).
 * Partners cannot request unpublished drafts.
 * Favorites + personal sales link are additive (fail soft when missing).
 */
export async function GET(request: Request) {
  try {
    const gate = await requireApprovedCspOperationalApiAccess();
    if (!gate.ok) return gate.response;

    const productKey = new URL(request.url).searchParams.get("product_key");
    const result = await callCspRpc(gate.access.supabase, "csp_list_sales_materials", {
      p_include_unpublished: false,
      p_product_key: productKey && productKey.trim() ? productKey.trim() : null,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }

    const payload = (result.data ?? { found: true, materials: [] }) as {
      found?: boolean;
      materials?: unknown[];
    };

    let favoriteIds: string[] = [];
    const favorites = await callCspRpc(gate.access.supabase, "mm_list_favorites");
    if (favorites.ready) {
      const ids = (favorites.data as { material_ids?: unknown } | null)?.material_ids;
      if (Array.isArray(ids)) {
        favoriteIds = ids.map((id) => String(id)).filter(Boolean);
      }
    }

    let personalSalesLink: string | null = null;
    const overview = await callCspRpc(gate.access.supabase, "csp_get_partner_overview");
    if (overview.ready) {
      const view = parseCspPortalView(overview.data);
      if (isCspPublicSellingStatus(view.overview.partnerStatus)) {
        const active = view.links.find((l) => l.active && l.code);
        if (active?.code) {
          personalSalesLink = buildCspPublicLinkPath({
            code: active.code,
            productKey: productKey && productKey.trim() ? productKey.trim() : "kompis_web",
            channel: active.channel || "referral_link",
          });
        }
      }
    }

    return NextResponse.json(
      {
        ...payload,
        found: true,
        favorite_ids: favoriteIds,
        personal_sales_link: personalSalesLink,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "materials_load_failed" }, { status: 500, headers: NO_STORE });
  }
}
