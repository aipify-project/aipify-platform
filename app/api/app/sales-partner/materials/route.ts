import { NextResponse } from "next/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  buildCspPublicLinkPath,
  callCspRpc,
  failClosedJson,
  isCspLinkCode,
} from "@/lib/certified-sales-partner";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { createClient } from "@/lib/supabase/server";
import { MERCHANT_MATERIALS_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/merchant-materials-gate";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Materials catalog for APP Sales Partner.
 *
 * tenant_commercial → empty tenant materials until program materials Core is LIVE
 *   (never CSP/Aipify Growth Partner design proposals).
 * csp/growth → existing CSP materials spine (published only).
 * Upload/publish remain fail-closed until separate MM YES tokens.
 */
export async function GET(request: Request) {
  try {
    const access = await resolveCommercialPanelAccess();
    if (access.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized", found: false }, { status: 401, headers: NO_STORE });
    }
    if (access.kind === "unavailable") {
      return NextResponse.json(
        {
          error: access.reason,
          found: false,
          access_state: "temporarily_unavailable",
          entitlement_state: access.entitlementState,
        },
        { status: 503, headers: NO_STORE },
      );
    }
    if (access.kind === "denied") {
      return NextResponse.json(
        {
          error: access.reason,
          found: false,
          access_state: "forbidden",
          entitlement_state: access.entitlementState,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    if (access.source === "tenant_commercial") {
      if (!MERCHANT_MATERIALS_WRITES_ACTIVATED) {
        return NextResponse.json(
          {
            found: true,
            materials: [],
            favorite_ids: [],
            personal_sales_link: null,
            access_source: access.source,
            program_id: access.programId,
            writes_activated: false,
            notice: "tenant_materials_unconfigured",
            empty_reason: "no_tenant_materials_yet",
          },
          { headers: NO_STORE },
        );
      }

      const supabase = await createClient();
      const { data, error } = await supabase.rpc("list_sales_partner_merchant_materials", {
        p_program_key: "tenant_commercial",
        p_include_drafts: true,
      });
      if (error) {
        return NextResponse.json(
          { error: error.message, found: false, writes_activated: true },
          { status: 500, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; materials?: unknown[]; program_id?: string };
      return NextResponse.json(
        {
          found: true,
          materials: Array.isArray(payload.materials) ? payload.materials : [],
          favorite_ids: [],
          personal_sales_link: null,
          access_source: access.source,
          program_id: payload.program_id ?? access.programId,
          writes_activated: true,
          notice: "tenant_materials_core",
        },
        { headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const productKey = new URL(request.url).searchParams.get("product_key");
    const result = await callCspRpc(supabase, "csp_list_sales_materials", {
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
    const favorites = await callCspRpc(supabase, "mm_list_favorites");
    if (favorites.ready) {
      const ids = (favorites.data as { material_ids?: unknown } | null)?.material_ids;
      if (Array.isArray(ids)) {
        favoriteIds = ids.map((id) => String(id)).filter(Boolean);
      }
    }

    // Core-issued personal sales link only — never invent referral codes.
    let personalSalesLink: string | null = null;
    const overview = await callCspRpc(supabase, "csp_get_partner_overview");
    if (overview.ready) {
      const view = parseCspPortalView(overview.data);
      const active = view.links.find((l) => l.active && isCspLinkCode(l.code));
      if (active?.code) {
        personalSalesLink = buildCspPublicLinkPath({
          code: active.code,
          productKey: productKey && productKey.trim() ? productKey.trim() : "kompis_web",
          channel: active.channel || "referral_link",
        });
      }
    }

    return NextResponse.json(
      {
        ...payload,
        found: true,
        favorite_ids: favoriteIds,
        personal_sales_link: personalSalesLink,
        access_source: access.source,
        program_id: access.programId,
        writes_activated: false,
        notice: "published_catalog_read_only",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "materials_load_failed", found: false }, { status: 500, headers: NO_STORE });
  }
}
