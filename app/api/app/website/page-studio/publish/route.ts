import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { resolveProductCatalogLocale } from "@/lib/product-catalog/catalog-locale";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { resolvePageStudioEntitlements } from "@/lib/website-page-studio/entitlements";
import { executePageStudioLivePublish } from "@/lib/website-page-studio/publish-workflow";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/**
 * POST — LIVE publish path. Remains YES-gated until ownerYesArmed / package armed.
 * Customer confirmation alone never bypasses the Production YES gate.
 */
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

    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId: access.context.organization_id ?? "unknown",
      kind: "write",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests.", code: "rate_limited" },
        { status: 429, headers },
      );
    }

    const sessionLocale = matchCustomerActiveLocale(await getLocale());
    const catalogLocale = sessionLocale ? resolveProductCatalogLocale(sessionLocale) : null;
    const catalog = catalogLocale
      ? await loadAppSoftwareCatalog(catalogLocale).catch(() => null)
      : null;
    const entitlements = resolvePageStudioEntitlements(catalog?.activeProductKeys ?? null);
    if (!entitlements.entitled) {
      return NextResponse.json({ ok: false, code: "entitlement_denied" }, { status: 403, headers });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await executePageStudioLivePublish({
      supabase,
      candidateId: typeof body.candidateId === "string" ? body.candidateId : "",
      expectedCurrentVersionId:
        typeof body.expectedCurrentVersionId === "string"
          ? body.expectedCurrentVersionId
          : null,
      internalReason: typeof body.internalReason === "string" ? body.internalReason : "",
      confirmation: body.confirmation === true,
      idempotencyKey:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
    });

    if (!result.ok) {
      const status =
        result.errorCode === "live_publication_yes_gated"
          ? 403
          : result.errorCode === "confirmation_required"
            ? 400
            : 400;
      return NextResponse.json(result, { status, headers });
    }

    return NextResponse.json(result, { headers });
  } catch (error) {
    const mapped = mapKompisOperatorRpcError(error instanceof Error ? error.message : "");
    return NextResponse.json(
      { ok: false, code: mapped.code, livePublicationArmed: false },
      { status: mapped.status, headers },
    );
  }
}
