import { SalesPartnerRecruitmentPreviewClient } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentPreviewClient";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import {
  isCustomerActiveLocale,
  type CustomerActiveLocale,
} from "@/lib/i18n/customer-active-locale-registry";

/**
 * Full-page operator preview — same public recruitment template; submit disabled.
 * Chrome labels follow selected content locale (query), not APP UI locale.
 * Feature owner: CUSTOMER APP.
 */
export default async function SalesPartnerRecruitmentPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ contentLocale?: string }>;
}) {
  const params = await searchParams;
  const appLocale = await getLocale();
  const contentLocale: CustomerActiveLocale = isCustomerActiveLocale(params.contentLocale ?? "")
    ? (params.contentLocale as CustomerActiveLocale)
    : isCustomerActiveLocale(appLocale)
      ? appLocale
      : "en";

  const dict = await getCustomerAppDictionaryForSplits(contentLocale, ["growthPartners"]);
  const t = createTranslator(dict);
  const NS = "customerApp.salesPartnerCommercial.recruitment";

  return (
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
  );
}
