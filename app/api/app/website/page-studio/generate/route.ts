import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";
import { assertKompisOperatorRateLimit } from "@/lib/kompis-operator/rate-limit";
import { mapKompisOperatorRpcError } from "@/lib/kompis-operator/parse";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { getLocale } from "@/lib/i18n/get-locale";
import { resolveProductCatalogLocale } from "@/lib/product-catalog/catalog-locale";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { generateIntelligentWebsiteFromIntent } from "@/lib/website-page-studio/intelligent-generation";
import { persistIntelligentWebsiteDocuments } from "@/lib/website-page-studio/persist";
import { resolvePageStudioEntitlements } from "@/lib/website-page-studio/entitlements";
import { resolvePageStudioCapabilityLinks } from "@/lib/website-page-studio/capability-integration";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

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
    const requestedDefault = typeof body.defaultLocale === "string" ? body.defaultLocale.trim() : "";
    const defaultLocale = requestedDefault
      ? matchCustomerActiveLocale(requestedDefault)
      : matchCustomerActiveLocale(await getLocale());
    if (!defaultLocale) {
      return NextResponse.json(
        { ok: false, code: "missing_locale_copy" },
        { status: 400, headers },
      );
    }
    const requestedLocales = Array.isArray(body.locales)
      ? body.locales.filter((l): l is string => typeof l === "string")
      : [defaultLocale];
    const locales = requestedLocales
      .map((l) => matchCustomerActiveLocale(l))
      .filter((l): l is NonNullable<typeof l> => Boolean(l));
    if (locales.length === 0 || locales.length !== requestedLocales.length) {
      return NextResponse.json(
        { ok: false, code: "missing_locale_copy" },
        { status: 400, headers },
      );
    }

    let entitlements = resolvePageStudioEntitlements(null);
    const catalogLocale = resolveProductCatalogLocale(defaultLocale);
    if (catalogLocale) {
      try {
        const catalog = await loadAppSoftwareCatalog(catalogLocale);
        entitlements = resolvePageStudioEntitlements(catalog.activeProductKeys);
      } catch {
        entitlements = resolvePageStudioEntitlements(null);
      }
    }

    const capabilityLinks = resolvePageStudioCapabilityLinks({
      organizationId,
      entitlements,
      locale: defaultLocale,
      overrides: {
        bookingPath:
          typeof body.bookingPath === "string" ? body.bookingPath : undefined,
        productPath:
          typeof body.productPath === "string" ? body.productPath : undefined,
        checkoutPath:
          typeof body.checkoutPath === "string" ? body.checkoutPath : undefined,
        connectPath:
          typeof body.connectPath === "string" ? body.connectPath : undefined,
        rentalPath:
          typeof body.rentalPath === "string" ? body.rentalPath : undefined,
      },
    });

    const generated = generateIntelligentWebsiteFromIntent({
      organizationId,
      actorId: user.id,
      customerIntent,
      defaultLocale,
      locales,
      entitlementGranted: entitlements.entitled,
      publicBrandHints: {
        businessName:
          typeof body.businessName === "string" ? body.businessName : undefined,
        industryHint:
          typeof body.industryHint === "string" ? body.industryHint : undefined,
        toneHint: typeof body.toneHint === "string" ? body.toneHint : undefined,
      },
      capabilityPaths: {
        bookingPath: capabilityLinks.bookingPath,
        productPath: capabilityLinks.productPath,
        checkoutPath: capabilityLinks.checkoutPath,
        connectPath: capabilityLinks.connectPath,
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
        capabilityLinks,
        entitlements: {
          entitled: entitlements.entitled,
          activeProductKeys: entitlements.activeProductKeys,
          capabilities: [...entitlements.capabilities],
          unavailable: entitlements.unavailable,
        },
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
