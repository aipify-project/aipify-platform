import type { ReactNode } from "react";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import type { SalesPartnerOwnerTabId } from "@/lib/sales-partner-commercial-product/owner-module-tabs";
import { SalesPartnerOwnerTabNav } from "./SalesPartnerOwnerTabNav";

export async function SalesPartnerCommercialShell({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const labels: Record<SalesPartnerOwnerTabId, string> = {
    overview: t("customerApp.portalStructure.nav.salesPartnerOverview"),
    sellers: t("customerApp.portalStructure.nav.salesPartnerSellers"),
    sales: t("customerApp.portalStructure.nav.salesPartnerCommissions"),
    marketing: t("customerApp.portalStructure.nav.salesPartnerMarketing"),
    communication: t("customerApp.portalStructure.nav.salesPartnerMessages"),
    settings: t("customerApp.portalStructure.nav.salesPartnerSettings"),
  };

  return (
    <div className="space-y-4">
      <SalesPartnerOwnerTabNav labels={labels} />
      {children}
    </div>
  );
}
