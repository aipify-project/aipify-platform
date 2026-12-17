import { NextResponse } from "next/server";
import {
  buildEligibleAcademyCatalog,
  CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC,
} from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/certified-sales-partner/academy/courses?locale=
 * Lists eligible published Academy courses for the authenticated seller.
 * Prefers Core RPC; falls back to built-in Aipify tracks when RPC is absent.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(request.url);
    const localeParam = url.searchParams.get("locale");
    const locale =
      localeParam && (LOCALES as readonly string[]).includes(localeParam) ? localeParam : DEFAULT_LOCALE;

    let corePayload: unknown = null;
    try {
      const { data, error } = await supabase.rpc(CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC, {
        p_locale: locale,
      });
      if (!error && data != null) corePayload = data;
    } catch {
      corePayload = null;
    }

    const catalog = buildEligibleAcademyCatalog({
      locale,
      blurbs: {
        kompis_web: "",
        kompis_bedrift: "",
        sales_partner: "",
      },
      corePayload: corePayload ?? undefined,
    });

    return NextResponse.json({
      ready: catalog.ready,
      using_fallback: catalog.usingFallback,
      rpc: CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC,
      courses: catalog.courses,
      error: catalog.error,
    });
  } catch {
    return NextResponse.json({ error: "courses_unavailable" }, { status: 503 });
  }
}
