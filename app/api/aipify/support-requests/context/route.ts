import { NextResponse } from "next/server";
import { loadSupportRequestContext } from "@/lib/app-portal/support-requests/load-context";
import type { SupportProductLabelMap } from "@/lib/app-portal/support-requests/context-dto";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { isValidLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

async function resolveLocale(request: Request): Promise<Locale> {
  const url = new URL(request.url);
  const fromQuery = (url.searchParams.get("locale") ?? "").trim().toLowerCase();
  if (isValidLocale(fromQuery)) return fromQuery;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([a-z]{2})`, "i"));
  const fromCookie = (match?.[1] ?? "").toLowerCase();
  if (isValidLocale(fromCookie)) return fromCookie;
  return getLocale();
}

async function productLabelsForLocale(locale: Locale): Promise<SupportProductLabelMap> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["settings"]);
  const t = createTranslator(dict);
  const ns = "customerApp.commercialPackages.portfolio";
  return {
    kompis_web: t(`${ns}.kompisWeb`),
    kompis_bedrift: t(`${ns}.kompisBedrift`),
    sales_partner: t(`${ns}.salesPartner`),
  };
}

/**
 * GET /api/aipify/support-requests/context
 * Sender identity + licensed products for the support create form.
 * Session-scoped only — never accepts tenant/customer ids from the client.
 */
export async function GET(request: Request) {
  try {
    const locale = await resolveLocale(request);
    const result = await loadSupportRequestContext(await productLabelsForLocale(locale));
    if (!result.ok) {
      const status = result.error === "unauthorized" ? 401 : 503;
      return NextResponse.json(result, { status, headers: NO_STORE });
    }
    return NextResponse.json(result, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, error: "unavailable" },
      { status: 503, headers: NO_STORE }
    );
  }
}
