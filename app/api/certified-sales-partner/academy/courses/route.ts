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

function isMissingRpc(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist")) ||
    m.includes("pgrst202") ||
    m.includes("42883")
  );
}

/**
 * GET /api/certified-sales-partner/academy/courses?locale=
 * Lists eligible published Academy courses for the authenticated seller.
 * Prefers Core RPC; falls back to built-in Aipify tracks only when the RPC is absent.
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
    let rpcMissing = false;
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
      else if (error && isMissingRpc(error.message ?? "")) rpcMissing = true;
      else if (error) {
        return NextResponse.json({ error: "courses_unavailable", ready: false, courses: [] }, { status: 503 });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (isMissingRpc(message)) rpcMissing = true;
      else {
        return NextResponse.json({ error: "courses_unavailable", ready: false, courses: [] }, { status: 503 });
      }
    }

    const catalog = await enrichEligibleAcademyCatalogPresentation(
      await enrichEligibleAcademyCatalogCompanyIssuers(
        buildEligibleAcademyCatalog({
          locale,
          blurbs: {
            kompis_web: "",
            kompis_bedrift: "",
            sales_partner: "",
          },
          corePayload: rpcMissing ? undefined : (corePayload ?? undefined),
        }),
      ),
      locale,
    );

    if (!rpcMissing && corePayload == null) {
      return NextResponse.json({ error: "courses_unavailable", ready: false, courses: [] }, { status: 503 });
    }

    if (!rpcMissing && catalog.error) {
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
