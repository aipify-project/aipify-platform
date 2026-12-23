import { NextResponse } from "next/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  buildCspPublicLinkPath,
  callCspRpc,
  failClosedJson,
  isCspLinkCode,
} from "@/lib/certified-sales-partner";
import { parseCspPortalView } from "@/lib/certified-sales-partner/portal-view";
import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { MERCHANT_MATERIALS_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/merchant-materials-gate";
import { loadPublishedMerchantMaterialsForSeller } from "@/lib/sales-partner-commercial-product/seller-merchant-materials-load";
import { denyPendingCspOperationalAccess } from "@/lib/certified-sales-partner/seller-operational-access";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Materials catalog for APP Sales Partner.
 *
 * tenant_commercial → empty tenant materials until program materials Core is LIVE
 *   (never CSP/Aipify Growth Partner design proposals).
 * tenant_seller → published materials for authorized companies only.
 * csp/growth → existing CSP materials spine (published only).
 * Upload/publish remain fail-closed until separate MM YES tokens.
 */
export async function GET(request: Request) {
  try {
    const access = await resolveCommercialPanelAccess();
    if (access.kind === "unauthorized") {
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized", found: false },
        { status: 401, headers: NO_STORE },
      );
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
    const learnerClient = await createClient();
    const sessionUser = await getAuthenticatedUserFromSession(learnerClient);
    const learnerUserId =
      access.kind === "allowed" ? access.userId : sessionUser?.id ?? "";
    const learner = learnerUserId
      ? await resolveAcademyLearnerAccess({
          supabase: learnerClient,
          authUserId: learnerUserId,
        })
      : { allowed: false, membershipOnly: false };

    if (access.kind === "denied" && !learner.membershipOnly) {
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

    if (
      access.kind === "allowed" &&
      access.source !== "tenant_seller" &&
      access.source !== "tenant_commercial"
    ) {
      const pendingDenied = await denyPendingCspOperationalAccess(access.userId);
      if (pendingDenied && !learner.membershipOnly) {
        return NextResponse.json(
          { error: "forbidden", error_code: "forbidden", found: false, access_state: "forbidden" },
          { status: 403, headers: NO_STORE },
        );
      }
    }

    if (
      learner.membershipOnly ||
      (access.kind === "allowed" && access.source === "tenant_seller")
    ) {
      const supabase = await createClient();
      const loaded = await loadPublishedMerchantMaterialsForSeller({ supabase });
      if (!loaded.ok) {
        return NextResponse.json(
          {
            error: loaded.reason,
            found: false,
            materials: [],
            writes_activated: false,
            access_source: access.kind === "allowed" ? access.source : "tenant_seller",
          },
          { status: loaded.reason === "unavailable" ? 503 : 403, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          found: true,
          materials: loaded.materials,
          favorite_ids: [],
          personal_sales_link: null,
          access_source: access.kind === "allowed" ? access.source : "tenant_seller",
          program_id: access.kind === "allowed" ? access.programId : null,
          writes_activated: false,
          notice: "tenant_seller_published_materials",
        },
        { headers: NO_STORE },
      );
    }

    if (access.kind !== "allowed") {
      return NextResponse.json(
        { error: "forbidden", error_code: "forbidden", found: false, access_state: "forbidden" },
        { status: 403, headers: NO_STORE },
      );
    }

    if (access.source === "tenant_commercial") {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("list_sales_partner_merchant_materials", {
        p_program_key: "tenant_commercial",
        p_include_drafts: true,
      });
      if (error) {
        return NextResponse.json(
          {
            found: false,
            error: "materials_unavailable",
            materials: [],
            favorite_ids: [],
            personal_sales_link: null,
            access_source: access.source,
            program_id: access.programId,
            writes_activated: MERCHANT_MATERIALS_WRITES_ACTIVATED,
            notice: "tenant_materials_unconfigured",
          },
          { status: 503, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; materials?: unknown[]; program_id?: string };
      if (payload.ok === false) {
        return NextResponse.json(
          {
            found: false,
            error: "materials_unavailable",
            materials: [],
            access_source: access.source,
            program_id: payload.program_id ?? access.programId,
            writes_activated: MERCHANT_MATERIALS_WRITES_ACTIVATED,
            notice: "tenant_materials_unconfigured",
          },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          found: true,
          materials: Array.isArray(payload.materials) ? payload.materials : [],
          favorite_ids: [],
          personal_sales_link: null,
          access_source: access.source,
          program_id: payload.program_id ?? access.programId,
          writes_activated: MERCHANT_MATERIALS_WRITES_ACTIVATED,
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
      if (isCspPublicSellingStatus(view.overview.partnerStatus)) {
        const active = view.links.find((l) => l.active && isCspLinkCode(l.code));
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

/**
 * Merchant materials writers — upsert / publish / attach_file.
 * Fail-closed until MERCHANT_MATERIALS_WRITES_ACTIVATED.
 */
export async function POST(request: Request) {
  try {
    const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
    if (access.kind === "unauthorized") {
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized", ok: false },
        { status: 401, headers: NO_STORE },
      );
    }
    if (
      access.kind !== "allowed" ||
      access.source !== "tenant_commercial" ||
      !access.organizationId ||
      !access.programId
    ) {
      return NextResponse.json({ error: "forbidden", ok: false }, { status: 403, headers: NO_STORE });
    }
    if (!MERCHANT_MATERIALS_WRITES_ACTIVATED) {
      return NextResponse.json(
        { error: "materials_writes_not_activated", ok: false, persisted: false },
        { status: 423, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      material_id?: string | null;
      title?: string;
      body?: string;
      external_url?: string | null;
      idempotency_key?: string;
      confirmation?: boolean;
      category?: string;
      storage_path?: string;
      original_filename?: string;
      mime_type?: string;
      byte_size?: number;
      checksum_sha256?: string;
    } | null;

    const action = typeof body?.action === "string" ? body.action.trim() : "";
    const idempotencyKey =
      typeof body?.idempotency_key === "string" && body.idempotency_key.trim()
        ? body.idempotency_key.trim().slice(0, 128)
        : `mat:${access.organizationId}:${Date.now()}`;

    const supabase = await createClient();

    if (action === "upsert") {
      const title = typeof body?.title === "string" ? body.title.trim() : "";
      if (!title) {
        return NextResponse.json({ ok: false, error: "title_required" }, { status: 400, headers: NO_STORE });
      }
      const materialId =
        typeof body?.material_id === "string" && /^[0-9a-f-]{36}$/i.test(body.material_id.trim())
          ? body.material_id.trim()
          : null;
      const { data, error } = await supabase.rpc("upsert_sales_partner_merchant_material", {
        p_program_key: "tenant_commercial",
        p_material_id: materialId,
        p_title: title,
        p_body: typeof body?.body === "string" ? body.body : "",
        p_external_url: typeof body?.external_url === "string" ? body.external_url : null,
        p_idempotency_key: idempotencyKey,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "materials_write_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; material?: { id?: string }; reason?: string };
      return NextResponse.json(
        {
          ok: payload.ok === true,
          persisted: payload.persisted === true,
          material_id: payload.material?.id ?? null,
          material: payload.material ?? null,
          error: payload.ok ? undefined : payload.reason ?? "upsert_failed",
        },
        { status: payload.ok ? 200 : 400, headers: NO_STORE },
      );
    }

    if (action === "publish") {
      const materialId =
        typeof body?.material_id === "string" ? body.material_id.trim() : "";
      if (!/^[0-9a-f-]{36}$/i.test(materialId)) {
        return NextResponse.json({ ok: false, error: "invalid_material_id" }, { status: 400, headers: NO_STORE });
      }
      if (body?.confirmation !== true) {
        return NextResponse.json({ ok: false, error: "confirmation_required" }, { status: 400, headers: NO_STORE });
      }
      const { data, error } = await supabase.rpc("publish_sales_partner_merchant_material", {
        p_material_id: materialId,
        p_confirmation: true,
        p_idempotency_key: idempotencyKey,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "materials_write_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; reason?: string; status?: string };
      return NextResponse.json(
        {
          ok: payload.ok === true,
          persisted: payload.persisted === true,
          status: payload.status ?? null,
          error: payload.ok ? undefined : payload.reason ?? "publish_failed",
        },
        { status: payload.ok ? 200 : 400, headers: NO_STORE },
      );
    }

    if (action === "attach_file") {
      const materialId =
        typeof body?.material_id === "string" ? body.material_id.trim() : "";
      const category = typeof body?.category === "string" ? body.category.trim() : "";
      const storagePath = typeof body?.storage_path === "string" ? body.storage_path.trim() : "";
      const originalFilename =
        typeof body?.original_filename === "string" ? body.original_filename.trim() : "";
      const mimeType = typeof body?.mime_type === "string" ? body.mime_type.trim() : "";
      const checksum =
        typeof body?.checksum_sha256 === "string" ? body.checksum_sha256.trim().toLowerCase() : "";
      const byteSize =
        typeof body?.byte_size === "number" && Number.isFinite(body.byte_size)
          ? Math.floor(body.byte_size)
          : NaN;
      if (
        !/^[0-9a-f-]{36}$/i.test(materialId) ||
        !category ||
        !storagePath ||
        !originalFilename ||
        !mimeType ||
        !/^[0-9a-f]{64}$/.test(checksum) ||
        !Number.isFinite(byteSize) ||
        byteSize < 1
      ) {
        return NextResponse.json({ ok: false, error: "invalid_attach_payload" }, { status: 400, headers: NO_STORE });
      }
      const { data, error } = await supabase.rpc("attach_sales_partner_merchant_material_file", {
        p_material_id: materialId,
        p_category: category,
        p_storage_path: storagePath,
        p_original_filename: originalFilename,
        p_mime_type: mimeType,
        p_byte_size: byteSize,
        p_checksum_sha256: checksum,
        p_idempotency_key: idempotencyKey,
      });
      if (error) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "materials_write_failed" },
          { status: 503, headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as { ok?: boolean; persisted?: boolean; reason?: string };
      return NextResponse.json(
        {
          ok: payload.ok === true,
          persisted: payload.persisted === true,
          error: payload.ok ? undefined : payload.reason ?? "attach_failed",
        },
        { status: payload.ok ? 200 : 400, headers: NO_STORE },
      );
    }

    return NextResponse.json({ ok: false, error: "unsupported_action" }, { status: 400, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "materials_write_failed", ok: false }, { status: 500, headers: NO_STORE });
  }
}
