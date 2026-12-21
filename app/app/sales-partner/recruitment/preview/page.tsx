import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { SalesPartnerRecruitmentPreviewClient } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentPreviewClient";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { isValidLocale, type Locale } from "@/lib/i18n/config";
import { isCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { isBcp47LocaleTagFormat } from "@/lib/platform-kompis/locale-contract";

/**
 * Full-page operator preview — same public recruitment template; submit disabled.
 * Content locale follows the selected recruitment language. Chrome labels use that locale when APP translations exist; otherwise they stay on the operator APP locale.
 * Feature owner: CUSTOMER APP.
 */
export default async function SalesPartnerRecruitmentPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ contentLocale?: string }>;
}) {
  const params = await searchParams;
  const appLocale = await getLocale();
  const requested = (params.contentLocale ?? "").trim().toLowerCase();
  const contentLocale =
    isCustomerActiveLocale(requested) || isBcp47LocaleTagFormat(requested)
      ? requested
      : appLocale;
  const chromeLocale: Locale = isValidLocale(contentLocale) ? contentLocale : appLocale;

  const dict = await getCustomerAppDictionaryForSplits(chromeLocale, [
    "growthPartners",
    "portalStructure",
  ]);
  const t = createTranslator(dict);
  const NS = "customerApp.salesPartnerCommercial.recruitment";
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${t(`${NS}.fullPreviewBanner`)}`}
        />
      </div>
      <SalesPartnerRecruitmentPreviewClient
        contentLocale={contentLocale}
        labels={{
          formPreview: t(`${NS}.formPreview`),
          formSubmit: t(`${NS}.formSubmit`),
          formSubmitDisabled: t(`${NS}.formSubmitDisabled`),
          noIncomePromise: t(`${NS}.noIncomePromise`),
          benefitsTitle: t(`${NS}.benefitsSectionTitle`),
          criteriaTitle: t(`${NS}.criteriaSectionTitle`),
          terms: t(`customerApp.salesPartnerCommercial.fields.terms`),
          privacy: t(`customerApp.salesPartnerCommercial.fields.privacy`),
          previewModeBanner: t(`${NS}.fullPreviewBanner`),
          applyName: t(`${NS}.applyName`),
          applyEmail: t(`${NS}.applyEmail`),
          unavailable: t(`${NS}.fullPreviewUnavailable`),
          backToEditor: t(`${NS}.fullPreviewBack`),
        }}
      />
    </div>
  );
}
