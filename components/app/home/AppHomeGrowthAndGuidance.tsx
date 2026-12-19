import { CompanyEstablishmentGuidance } from "@/components/app/company-guidance/CompanyEstablishmentGuidance";
import { AppGrowthRecommendations } from "@/components/app/growth/AppGrowthRecommendations";
import { loadCompanyGuidanceState } from "@/lib/app/company-guidance/load";
import { loadAppGrowthHomeState } from "@/lib/app/growth/load";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";

export async function AppHomeGrowthAndGuidance({
  locale,
  showCompanyGuidance,
  showGrowth = true,
}: {
  locale: Locale;
  showCompanyGuidance: boolean;
  showGrowth?: boolean;
}) {
  const dict = await getDictionary(locale, ["shell"]);
  const t = createTranslator(dict);
  const [guidance, growth] = await Promise.all([
    showCompanyGuidance ? loadCompanyGuidanceState() : Promise.resolve(null),
    showGrowth ? loadAppGrowthHomeState(locale) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-4">
      {showGrowth && growth ? (
      <AppGrowthRecommendations
        labels={{
          sellerTitle: t("shell.appGrowth.sellerTitle"),
          sellerBody: t("shell.appGrowth.sellerBody"),
          sellerCta: t("shell.appGrowth.sellerCta"),
          storeTitle: t("shell.appGrowth.storeTitle"),
          storeBody: t("shell.appGrowth.storeBody"),
          storeCta: t("shell.appGrowth.storeCta"),
          pendingTitle: t("shell.appGrowth.pendingTitle"),
          pendingBody: t("shell.appGrowth.pendingBody"),
          pendingCta: t("shell.appGrowth.pendingCta"),
          academyTitle: t("shell.appGrowth.academyTitle"),
          academyBody: t("shell.appGrowth.academyBody"),
          academyCta: t("shell.appGrowth.academyCta"),
          activeTitle: t("shell.appGrowth.activeTitle"),
          activeBody: t("shell.appGrowth.activeBody"),
          activeCta: t("shell.appGrowth.activeCta"),
          blockedTitle: t("shell.appGrowth.blockedTitle"),
          blockedBody: t("shell.appGrowth.blockedBody"),
          blockedCta: t("shell.appGrowth.blockedCta"),
          unavailableTitle: t("shell.appGrowth.unavailableTitle"),
          unavailableBody: t("shell.appGrowth.unavailableBody"),
          dismiss: t("shell.appGrowth.dismiss"),
          publishedUnavailable: t("shell.appGrowth.publishedUnavailable"),
        }}
        sellerCard={growth.sellerCard}
        published={growth.published}
        publishedUnavailable={growth.publishedUnavailable}
      />
      ) : null}
      {showCompanyGuidance && guidance && !guidance.hasRegisteredCompany ? (
        <CompanyEstablishmentGuidance
          labels={{
            title: t("shell.companyGuidance.title"),
            body: t("shell.companyGuidance.body"),
            chooseCountry: t("shell.companyGuidance.chooseCountry"),
            askKompis: t("shell.companyGuidance.askKompis"),
            seePublicInfo: t("shell.companyGuidance.seePublicInfo"),
            countryLabel: t("shell.companyGuidance.countryLabel"),
            saveCountry: t("shell.companyGuidance.saveCountry"),
            saved: t("shell.companyGuidance.saved"),
            saveFailed: t("shell.companyGuidance.saveFailed"),
            noCountry: t("shell.companyGuidance.noCountry"),
            fallback: t("shell.companyGuidance.fallback"),
            norwayHint: t("shell.companyGuidance.norwayHint"),
            coveredHint: t("shell.companyGuidance.coveredHint"),
            sourceChecked: t("shell.companyGuidance.sourceChecked"),
            disclaimer: t("shell.companyGuidance.disclaimer"),
            legalCountryNote: t("shell.companyGuidance.legalCountryNote"),
            hasCompany: t("shell.companyGuidance.hasCompany"),
          }}
          locale={locale}
          initialCountry={guidance.establishmentCountry}
          hasRegisteredCompany={guidance.hasRegisteredCompany}
        />
      ) : null}
    </div>
  );
}
