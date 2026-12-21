import type { ReactNode } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { CertifiedSalesPartnerWorkspacePanel } from "@/components/partners-portal/CertifiedSalesPartnerWorkspacePanel";
import {
  getCustomerAppDictionaryForSplits,
  getDictionary,
} from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildCspWorkspaceLabels } from "@/lib/partners-portal/csp-workspace-labels";

const APP_NS = "customerApp.salesPartnerCommercial.approvedSeller";

export async function renderAppSellerSection(input: {
  titleKey: string;
  subtitleKey: string;
  children: (ctx: {
    locale: string;
    t: (key: string) => string;
    tApp: (key: string) => string;
  }) => ReactNode;
}) {
  const locale = await getLocale();
  const [appDict, partnersDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]),
    getDictionary(locale, ["partnersPortal"]),
  ]);
  const tApp = createTranslator(appDict);
  const t = createTranslator(partnersDict);
  const labels = buildCspWorkspaceLabels(
    t,
    "partnersPortal.certifiedSalesPartner.pages.leads.title",
    "partnersPortal.certifiedSalesPartner.pages.leads.subtitle",
  );
  labels.title = tApp(`${APP_NS}.${input.titleKey}`);
  labels.subtitle = tApp(`${APP_NS}.${input.subtitleKey}`);

  const askKompis = tApp("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
            {labels.title}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-[color:var(--aipify-text-secondary)]">
            {labels.subtitle}
          </p>
        </div>
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </header>
      <CertifiedSalesPartnerWorkspacePanel labels={labels}>
        {input.children({ locale, t, tApp })}
      </CertifiedSalesPartnerWorkspacePanel>
    </div>
  );
}
