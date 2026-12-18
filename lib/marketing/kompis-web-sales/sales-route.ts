import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { EXPLICIT_LOCALE_HEADER } from "@/lib/i18n/locale-cookie";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import {
  parseKompisWebSalesLabels,
  type KompisWebSalesLabels,
} from "@/lib/marketing/kompis-web-sales/labels";
import { resolveKompisWebSalesLocale } from "@/lib/marketing/kompis-web-sales/locale";
import {
  buildUnifiedCheckoutLabels,
  type UnifiedCheckoutLabels,
} from "@/lib/unified-checkout/labels";

export type KompisWebSalesRouteContext = {
  locale: PublicFooterEnabledLocale;
  labels: KompisWebSalesLabels;
  checkoutLabels: UnifiedCheckoutLabels;
  appName: string;
};

/** Shared loader for public sales routes — `?lang=` wins, then cookie, then English. */
export async function loadKompisWebSalesRouteContext(): Promise<KompisWebSalesRouteContext> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value ?? null;
  const explicitLocale = headerStore.get(EXPLICIT_LOCALE_HEADER);
  const locale = resolveKompisWebSalesLocale({ explicitLocale, cookieLocale });
  const dict = await getDictionary(locale, ["common", "marketing"]);
  const marketing = { ...(dict.marketing as Record<string, unknown>) };
  const common = dict.common as Record<string, string>;
  const labels = parseKompisWebSalesLabels(marketing, locale);
  const checkoutLabels = buildUnifiedCheckoutLabels(marketing.unifiedCheckout);
  return {
    locale,
    labels,
    checkoutLabels,
    appName: typeof common.appName === "string" ? common.appName : "Aipify",
  };
}
