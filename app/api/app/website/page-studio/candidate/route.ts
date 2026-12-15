import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { resolvePageStudioEntitlements } from "@/lib/website-page-studio/entitlements";
import { preparePageStudioPublishCandidate } from "@/lib/website-page-studio/publish-workflow";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** POST — build CMS candidate from Page Studio draft ids (not LIVE publish). */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;
    const organizationId = access.context.organization_id ?? "unknown";

    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId,
      kind: "write",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests.", code: "rate_limited" },
        { status: 429, headers },
      );
    }

    const catalog = await loadAppSoftwareCatalog("en").catch(() => null);
    const entitlements = resolvePageStudioEntitlements(catalog?.activeProductKeys ?? null);
    if (!entitlements.entitled) {
      return NextResponse.json({ ok: false, code: "entitlement_denied" }, { status: 403, headers });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const draftIds = Array.isArray(body.draftIds)
      ? body.draftIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
    const locales = Array.isArray(body.locales)
      ? body.locales.filter((l): l is string => typeof l === "string" && l.length > 0)
      : ["en"];
    const internalReason =
      typeof body.internalReason === "string" ? body.internalReason.trim() : "";

    const prepared = await preparePageStudioPublishCandidate({
      supabase,
      draftIds,
      locales,
      expectedDraftVersions:
        body.expectedDraftVersions && typeof body.expectedDraftVersions === "object"
          ? (body.expectedDraftVersions as Record<string, number>)
          : undefined,
      internalReason,
      idempotencyKey:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
    });

    if (!prepared.ok) {
      const mapped = mapKompisOperatorRpcError(prepared.errorCode);
      return NextResponse.json(
        { ok: false, code: prepared.errorCode },
        { status: mapped.status === 200 ? 400 : mapped.status, headers },
      );
    }

    return NextResponse.json({ ...prepared }, { headers });
  } catch (error) {
    const mapped = mapKompisOperatorRpcError(error instanceof Error ? error.message : "");
    return NextResponse.json(
      { ok: false, code: mapped.code, error: "Unable to prepare candidate." },
      { status: mapped.status, headers },
    );
  }
}
