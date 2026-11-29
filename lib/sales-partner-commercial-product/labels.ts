import type { Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import type { Translator } from "@/lib/i18n/translate";
import { createTranslator } from "@/lib/i18n/translate";
import type { SalesPartnerOnboardingStepId } from "./onboarding";
import { SALES_PARTNER_ONBOARDING_STEP_IDS } from "./onboarding";

const NS = "customerApp.salesPartnerCommercial";

const FEATURE_IDS = [
  "seller_portal",
  "admin_capacity",
  "white_label_branding",
  "standard_email_library",
  "marketing_materials",
  "checkout_purchase",
  "live_email_send",
  "seller_broadcast",
] as const;

export type SalesPartnerCommercialLabels = {
  salesTitle: string;
  salesSubtitle: string;
  howTitle: string;
  howBody: string;
  valueTitle: string;
  valueBody: string;
  adminVsSellerTitle: string;
  adminTitle: string;
  sellerTitle: string;
  adminRole: string;
  sellerRole: string;
  fieldCompany: string;
  fieldProgram: string;
  fieldPrimary: string;
  fieldSecondary: string;
  fieldWebsite: string;
  fieldSupport: string;
  fieldReplyTo: string;
  save: string;
  pricingTitle: string;
  pricingUnavailable: string;
  pricingExVat: string;
  pricingMonthly: string;
  pricingContact: string;
  pricingCheckoutClosed: string;
  pricingCapacityNote: string;
  featuresTitle: string;
  featureLabels: Record<string, string>;
  faqTitle: string;
  faq: Array<{ q: string; a: string }>;
  termsTitle: string;
  termsBody: string;
  ctaContact: string;
  ctaViewBranding: string;
  ctaViewEmails: string;
  ctaOnboarding: string;
  ctaMarketplace: string;
  statusAvailable: string;
  statusComingSoon: string;
  statusDepends: string;
  seatsLabel: string;
  brandingTitle: string;
  brandingSubtitle: string;
  brandingSaveBlocked: string;
  emailAdminTitle: string;
  emailAdminSubtitle: string;
  emailPreview: string;
  emailSendBlocked: string;
  emailRequired: string;
  emailOptional: string;
  emailEvent: string;
  emailCategory: string;
  emailStatus: string;
  emptyCatalog: string;
  retry: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  onboardingLicensePending: string;
  onboardingOpen: string;
  onboardingStatusPending: string;
  onboardingStatusBlocked: string;
  onboardingStatusUnavailable: string;
  onboardingSteps: Record<SalesPartnerOnboardingStepId, string>;
};

export function buildSalesPartnerCommercialLabels(t: Translator): SalesPartnerCommercialLabels {
  const featureLabels: Record<string, string> = {};
  for (const id of FEATURE_IDS) {
    featureLabels[id] = t(`${NS}.features.${id}`);
  }

  const onboardingSteps = {} as Record<SalesPartnerOnboardingStepId, string>;
  for (const id of SALES_PARTNER_ONBOARDING_STEP_IDS) {
    onboardingSteps[id] = t(`${NS}.onboarding.steps.${id}`);
  }

  return {
    salesTitle: t(`${NS}.sales.title`),
    salesSubtitle: t(`${NS}.sales.subtitle`),
    howTitle: t(`${NS}.sales.howTitle`),
    howBody: t(`${NS}.sales.howBody`),
    valueTitle: t(`${NS}.sales.valueTitle`),
    valueBody: t(`${NS}.sales.valueBody`),
    adminVsSellerTitle: t(`${NS}.sales.adminVsSellerTitle`),
    adminTitle: t(`${NS}.sales.adminTitle`),
    sellerTitle: t(`${NS}.sales.sellerTitle`),
    adminRole: t(`${NS}.sales.adminRole`),
    sellerRole: t(`${NS}.sales.sellerRole`),
    fieldCompany: t(`${NS}.fields.company`),
    fieldProgram: t(`${NS}.fields.program`),
    fieldPrimary: t(`${NS}.fields.primary`),
    fieldSecondary: t(`${NS}.fields.secondary`),
    fieldWebsite: t(`${NS}.fields.website`),
    fieldSupport: t(`${NS}.fields.support`),
    fieldReplyTo: t(`${NS}.fields.replyTo`),
    save: t(`${NS}.save`),
    pricingTitle: t(`${NS}.sales.pricingTitle`),
    pricingUnavailable: t(`${NS}.sales.pricingUnavailable`),
    pricingExVat: t(`${NS}.sales.pricingExVat`),
    pricingMonthly: t(`${NS}.sales.pricingMonthly`),
    pricingContact: t(`${NS}.sales.pricingContact`),
    pricingCheckoutClosed: t(`${NS}.sales.pricingCheckoutClosed`),
    pricingCapacityNote: t(`${NS}.sales.pricingCapacityNote`),
    featuresTitle: t(`${NS}.sales.featuresTitle`),
    featureLabels,
    faqTitle: t(`${NS}.sales.faqTitle`),
    faq: [1, 2, 3, 4].map((n) => ({
      q: t(`${NS}.sales.faq${n}q`),
      a: t(`${NS}.sales.faq${n}a`),
    })),
    termsTitle: t(`${NS}.sales.termsTitle`),
    termsBody: t(`${NS}.sales.termsBody`),
    ctaContact: t(`${NS}.sales.ctaContact`),
    ctaViewBranding: t(`${NS}.sales.ctaViewBranding`),
    ctaViewEmails: t(`${NS}.sales.ctaViewEmails`),
    ctaOnboarding: t(`${NS}.sales.ctaOnboarding`),
    ctaMarketplace: t(`${NS}.sales.ctaMarketplace`),
    statusAvailable: t(`${NS}.status.available`),
    statusComingSoon: t(`${NS}.status.comingSoon`),
    statusDepends: t(`${NS}.status.depends`),
    seatsLabel: t(`${NS}.sales.seatsLabel`),
    brandingTitle: t(`${NS}.branding.title`),
    brandingSubtitle: t(`${NS}.branding.subtitle`),
    brandingSaveBlocked: t(`${NS}.branding.saveBlocked`),
    emailAdminTitle: t(`${NS}.emailAdmin.title`),
    emailAdminSubtitle: t(`${NS}.emailAdmin.subtitle`),
    emailPreview: t(`${NS}.emailAdmin.preview`),
    emailSendBlocked: t(`${NS}.emailAdmin.sendBlocked`),
    emailRequired: t(`${NS}.emailAdmin.required`),
    emailOptional: t(`${NS}.emailAdmin.optional`),
    emailEvent: t(`${NS}.emailAdmin.event`),
    emailCategory: t(`${NS}.emailAdmin.category`),
    emailStatus: t(`${NS}.emailAdmin.status`),
    emptyCatalog: t(`${NS}.sales.emptyCatalog`),
    retry: t(`${NS}.retry`),
    onboardingTitle: t(`${NS}.onboarding.title`),
    onboardingSubtitle: t(`${NS}.onboarding.subtitle`),
    onboardingLicensePending: t(`${NS}.onboarding.licensePending`),
    onboardingOpen: t(`${NS}.onboarding.open`),
    onboardingStatusPending: t(`${NS}.onboarding.statusPending`),
    onboardingStatusBlocked: t(`${NS}.onboarding.statusBlocked`),
    onboardingStatusUnavailable: t(`${NS}.onboarding.statusUnavailable`),
    onboardingSteps,
  };
}

export async function getSalesPartnerCommercialLabels(
  locale: Locale,
): Promise<SalesPartnerCommercialLabels> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  return buildSalesPartnerCommercialLabels(createTranslator(dict));
}
