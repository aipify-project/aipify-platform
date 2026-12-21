import type { SellerApplicationStatusLabels } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";
import { humanizeTranslationKey } from "@/lib/i18n/humanize-key";

function translatedOrEnglish(
  t: (key: string) => string,
  key: string,
  english: string,
): string {
  const value = t(key);
  if (!value || value === key || value === humanizeTranslationKey(key) || value.startsWith("customerApp.")) {
    return english;
  }
  return value;
}

export function buildSellerApplicationLabels(
  t: (key: string) => string,
): SellerApplicationStatusLabels {
  const ns = "customerApp.portalStructure.sellerApplication";
  return {
    title: t(`${ns}.title`),
    intro: t(`${ns}.intro`),
    introApproved: translatedOrEnglish(
      t,
      "customerApp.salesPartnerCommercial.approvedSeller.introApproved",
      "Your seller application is approved. Complete Academy certification before sales links open. Buddy helps you continue.",
    ),
    statusLabelApproved: translatedOrEnglish(
      t,
      "customerApp.salesPartnerCommercial.approvedSeller.statusLabelApproved",
      "Seller status",
    ),
    greeting: t(`${ns}.greeting`),
    greetingFallback: t(`${ns}.greetingFallback`),
    statusLabel: t(`${ns}.statusLabel`),
    pendingStatus: t("customerApp.portalStructure.accountProfile.applicationUnderReview"),
    referenceLabel: t(`${ns}.referenceLabel`),
    companyLabel: t(`${ns}.companyLabel`),
    companyUnavailable: t(`${ns}.companyUnavailable`),
    submittedName: t(`${ns}.submittedName`),
    submittedCompany: t(`${ns}.submittedCompany`),
    submittedRegistration: t(`${ns}.submittedRegistration`),
    submittedAddress: t(`${ns}.submittedAddress`),
    submittedPhone: t(`${ns}.submittedPhone`),
    submittedCountry: t(`${ns}.submittedCountry`),
    submittedWebsite: t(`${ns}.submittedWebsite`),
    submittedSalesBackground: t(`${ns}.submittedSalesBackground`),
    submittedGender: t(`${ns}.submittedGender`),
    genderFemale: t(`${ns}.genderFemale`),
    genderMale: t(`${ns}.genderMale`),
    genderOther: t(`${ns}.genderOther`),
    genderPreferNot: t(`${ns}.genderPreferNot`),
    submittedNote: t(`${ns}.submittedNote`),
    payoutTitle: t(`${ns}.payoutTitle`),
    payoutBody: t(`${ns}.payoutBody`),
    payoutCta: t(`${ns}.payoutCta`),
    profileTitle: t(`${ns}.profileTitle`),
    profileBody: t(`${ns}.profileBody`),
    profileBodyApproved: translatedOrEnglish(
      t,
      "customerApp.salesPartnerCommercial.approvedSeller.profileBodyApproved",
      "Review and keep personal, company, and seller relationship details up to date.",
    ),
    profileCta: t(`${ns}.profileCta`),
    academyTitle: t(`${ns}.academyTitle`),
    academyBody: t(`${ns}.academyBody`),
    academyBodyPending: t(`${ns}.academyBodyPending`),
    academyProgress: t(`${ns}.academyProgress`),
    academyCta: t(`${ns}.academyCta`),
    salesTitle: t(`${ns}.salesTitle`),
    salesClosed: t(`${ns}.salesClosed`),
    salesClosedAfterApproval: translatedOrEnglish(
      t,
      "customerApp.salesPartnerCommercial.approvedSeller.salesClosedAfterApproval",
      "Sales links stay closed until certification and product rights are complete.",
    ),
    nextTitle: t(`${ns}.nextTitle`),
    nextPending: t(`${ns}.nextPending`),
    nextNeedsInformation: t(`${ns}.nextNeedsInformation`),
    nextApproved: t(`${ns}.nextApproved`),
    nextCertified: t(`${ns}.nextCertified`),
    nextCertWaitingApproval: t(`${ns}.nextCertWaitingApproval`),
    nextRejected: t(`${ns}.nextRejected`),
    cancelledTitle: t(`${ns}.cancelledTitle`),
    cancelledBody: t(`${ns}.cancelledBody`),
    productsCta: t(`${ns}.productsCta`),
    nextProducts: t(`${ns}.nextProducts`),
    askKompis: t(`${ns}.askKompis`),
  };
}
