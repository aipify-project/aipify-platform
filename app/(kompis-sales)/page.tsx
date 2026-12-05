import type { Metadata } from "next";
import KompisWebSalesJsonLd from "@/components/marketing/kompis-web-sales/KompisWebSalesJsonLd";
import KompisWebSalesPage from "@/components/marketing/kompis-web-sales/KompisWebSalesPage";
import { buildKompisWebSalesMetadata } from "@/lib/marketing/kompis-web-sales/sales-metadata";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";

/**
 * Public root `/` — restore approved Kompis Web / Buddy Web sales composition (pre-#886).
 * Same component and locale policy as `/kompis-web` (canonical alias redirects to `/`).
 */
export async function generateMetadata(): Promise<Metadata> {
  const { labels, locale } = await loadKompisWebSalesRouteContext();
  return buildKompisWebSalesMetadata(labels, "/", locale);
}

export default async function RootKompisWebSalesPage() {
  const { locale, labels, appName } = await loadKompisWebSalesRouteContext();

  return (
    <>
      <KompisWebSalesJsonLd />
      <KompisWebSalesPage labels={labels} locale={locale} appName={appName} />
    </>
  );
}
