import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { EXPLICIT_LOCALE_HEADER } from "@/lib/i18n/locale-cookie";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import { resolveKompisWebSalesLocale } from "@/lib/marketing/kompis-web-sales/locale";
import {
  parsePublicPlatformLabels,
  type PublicPlatformLabels,
} from "@/lib/marketing/public-platform/labels";

export type PublicPlatformRouteContext = {
  locale: PublicFooterEnabledLocale;
  labels: PublicPlatformLabels;
  appName: string;
};

export async function loadPublicPlatformRouteContext(): Promise<PublicPlatformRouteContext> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value ?? null;
  const explicitLocale = headerStore.get(EXPLICIT_LOCALE_HEADER);
  const locale = resolveKompisWebSalesLocale({ explicitLocale, cookieLocale });
  const dict = await getDictionary(locale, ["common", "marketing"]);
  const marketing = { ...(dict.marketing as Record<string, unknown>) };
  const common = dict.common as Record<string, string>;
  return {
    locale,
    labels: parsePublicPlatformLabels(marketing, locale),
    appName: typeof common.appName === "string" ? common.appName : "Aipify",
  };
}
