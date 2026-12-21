import { NextResponse } from "next/server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import {
  buildEligibleAcademyCatalog,
  CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC,
} from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { enrichEligibleAcademyCatalogCompanyIssuers } from "@/lib/certified-sales-partner/academy/enrich-company-issuer";
import { enrichEligibleAcademyCatalogPresentation } from "@/lib/certified-sales-partner/academy/enrich-catalog-presentation";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";
import { preparePublicSellerSalesJourney } from "@/lib/platform/public-seller-canonical-csp";

/**
 * GET /api/certified-sales-partner/academy/courses?locale=
 * Lists eligible published Academy courses for the authenticated seller.
 * Uses the Core RPC only. Missing catalog objects fail closed.
 */
export async function GET(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;

    const url = new URL(request.url);
    const localeParam = url.searchParams.get("locale");
    const locale =
      localeParam && (LOCALES as readonly string[]).includes(localeParam) ? localeParam : DEFAULT_LOCALE;

    let corePayload: unknown = null;
    try {
      await preparePublicSellerSalesJourney({
        supabase: gate.access.supabase,
        authUserId: gate.access.userId,
      });
    } catch {
      // Catalog listing stays available for an already eligible seller.
    }
    try {
      const { data, error } = await gate.access.supabase.rpc(CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC, {
        p_locale: locale,
      });
      if (!error && data != null) corePayload = data;
      else {
        return NextResponse.json({ error: "courses_unavailable", ready: false, courses: [] }, { status: 503 });
      }
    } catch {
      return NextResponse.json({ error: "courses_unavailable", ready: false, courses: [] }, { status: 503 });
    }

    const catalog = await enrichEligibleAcademyCatalogPresentation(
      await enrichEligibleAcademyCatalogCompanyIssuers(
        buildEligibleAcademyCatalog({
          locale,
          corePayload,
        }),
      ),
      locale,
    );

    if (corePayload == null || catalog.error) {
      const denied =
        catalog.error === "partner_not_eligible" || catalog.error === "partner_not_found";
      return NextResponse.json(
        { error: denied ? "Forbidden" : "courses_unavailable", ready: false, courses: [] },
        { status: denied ? 403 : 503 },
      );
    }

    return NextResponse.json({
      ready: catalog.ready,
      using_fallback: catalog.usingFallback,
      courses: catalog.courses,
      error: null,
    });
  } catch {
    return NextResponse.json({ error: "courses_unavailable" }, { status: 503 });
  }
}
