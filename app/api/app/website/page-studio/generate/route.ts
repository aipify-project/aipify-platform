import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { generateIntelligentWebsiteFromIntent } from "@/lib/website-page-studio/intelligent-generation";
import { persistIntelligentWebsiteDocuments } from "@/lib/website-page-studio/persist";
import { buildBookingWebsiteEmbedHandoff } from "@/lib/appointment-booking-engine/v2/website-embed-handoff";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

function hasKompisWebEntitlement(activeProductKeys: readonly string[] | null): boolean {
  if (!activeProductKeys) return false;
  return (
    activeProductKeys.includes("kompis_web") ||
    activeProductKeys.includes("website_kompis")
  );
}

/** POST — natural-language → plan → persist editable Page Studio drafts. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", code: "unauthorized" },
        { status: 401, headers },
      );
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const organizationId = access.context.organization_id ?? "";
    if (!organizationId) {
      return NextResponse.json(
        { error: "Organization required.", code: "organization_required" },
        { status: 403, headers },
      );
    }

    const rate = await assertKompisOperatorRateLimit({
      supabase,
      userId: user.id,
      organizationId,
      kind: "plan",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many requests.",
          code: "rate_limited",
          resetInSeconds: rate.resetInSeconds ?? 60,
        },
        { status: 429, headers },
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const customerIntent =
      typeof body.customerIntent === "string" ? body.customerIntent : "";
    const defaultLocale =
      typeof body.defaultLocale === "string" ? body.defaultLocale : "en";
    const locales = Array.isArray(body.locales)
      ? body.locales.filter((l): l is string => typeof l === "string")
      : [defaultLocale];

    let entitlementGranted = false;
    try {
      const catalog = await loadAppSoftwareCatalog(
        defaultLocale === "no" ||
          defaultLocale === "sv" ||
          defaultLocale === "da" ||
          defaultLocale === "pl" ||
          defaultLocale === "uk" ||
          defaultLocale === "es"
          ? defaultLocale
          : "en",
      );
      entitlementGranted = hasKompisWebEntitlement([...catalog.activeProductKeys]);
    } catch {
      entitlementGranted = false;
    }

    const bookingHandoff = buildBookingWebsiteEmbedHandoff({ organizationId });
    const bookingPath =
      bookingHandoff.ok && body.includeBooking === true
        ? bookingHandoff.handoff.embed.bookingPath
        : null;

    const generated = generateIntelligentWebsiteFromIntent({
      organizationId,
      actorId: user.id,
      customerIntent,
      defaultLocale,
      locales,
      entitlementGranted,
      publicBrandHints: {
        businessName:
          typeof body.businessName === "string" ? body.businessName : undefined,
        industryHint:
          typeof body.industryHint === "string" ? body.industryHint : undefined,
        toneHint: typeof body.toneHint === "string" ? body.toneHint : undefined,
      },
      capabilityPaths: {
        bookingPath,
        productPath:
          typeof body.productPath === "string" && body.productPath.startsWith("/")
            ? body.productPath
            : null,
        checkoutPath:
          typeof body.checkoutPath === "string" && body.checkoutPath.startsWith("/")
            ? body.checkoutPath
            : null,
        connectPath:
          typeof body.connectPath === "string" && body.connectPath.startsWith("/")
            ? body.connectPath
            : null,
      },
    });

    if (!generated.ok) {
      const status =
        generated.reason === "entitlement_denied"
          ? 403
          : generated.reason === "forbidden_markup"
            ? 400
            : 400;
      return NextResponse.json(
        { ok: false, code: generated.reason },
        { status, headers },
      );
    }

    const persisted = await persistIntelligentWebsiteDocuments({
      supabase,
      organizationId,
      plan: generated.plan,
      documents: generated.documents,
    });

    if (!persisted.ok) {
      const mapped = mapKompisOperatorRpcError(persisted.detail);
      return NextResponse.json(
        {
          ok: false,
          code: persisted.errorCode,
          error: "Draft could not be persisted.",
        },
        { status: mapped.status === 200 ? 500 : mapped.status, headers },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        plan: generated.plan,
        documents: generated.documents,
        drafts: persisted.drafts,
        navigationDraftId: persisted.navigationDraftId,
        studioOpenPath: persisted.studioOpenPath,
        messageKey: generated.messageKey,
        livePublicationArmed: false,
      },
      { headers },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const mapped = mapKompisOperatorRpcError(message);
    return NextResponse.json(
      { ok: false, code: mapped.code, error: "Unable to generate website draft." },
      { status: mapped.status, headers },
    );
  }
}
