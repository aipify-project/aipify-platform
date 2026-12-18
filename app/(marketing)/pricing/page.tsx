import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: "https://aipify.ai/#pricing" },
};

export default async function PricingPage() {
  const { locale } = await loadKompisWebSalesRouteContext();
  redirect(`/?lang=${encodeURIComponent(locale)}#pricing`);
}
