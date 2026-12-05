import { cookies } from "next/headers";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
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
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value ?? null;
  const locale = resolveKompisWebSalesLocale({ cookieLocale });
  const dict = await getDictionary(locale, ["common", "marketing"]);
  const marketing = { ...(dict.marketing as Record<string, unknown>) };
  const common = dict.common as Record<string, string>;
  return {
    locale,
    labels: parsePublicPlatformLabels(marketing),
    appName: typeof common.appName === "string" ? common.appName : "Aipify",
  };
}
