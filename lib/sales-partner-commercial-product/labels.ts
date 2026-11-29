import type { Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import type { Translator } from "@/lib/i18n/translate";
import { createTranslator } from "@/lib/i18n/translate";

const NS = "customerApp.salesPartnerCommercial";

export type SalesPartnerCommercialLabels = {
  salesTitle: string;
  salesSubtitle: string;
  howTitle: string;
  howBody: string;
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
  featuresTitle: string;
  faqTitle: string;
  faq: Array<{ q: string; a: string }>;
  ctaContact: string;
  ctaViewBranding: string;
  ctaViewEmails: string;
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
};

export function buildSalesPartnerCommercialLabels(t: Translator): SalesPartnerCommercialLabels {
  return {
    salesTitle: t(`${NS}.sales.title`),
    salesSubtitle: t(`${NS}.sales.subtitle`),
    howTitle: t(`${NS}.sales.howTitle`),
    howBody: t(`${NS}.sales.howBody`),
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
    featuresTitle: t(`${NS}.sales.featuresTitle`),
    faqTitle: t(`${NS}.sales.faqTitle`),
    faq: [1, 2, 3].map((n) => ({
      q: t(`${NS}.sales.faq${n}q`),
      a: t(`${NS}.sales.faq${n}a`),
    })),
    ctaContact: t(`${NS}.sales.ctaContact`),
    ctaViewBranding: t(`${NS}.sales.ctaViewBranding`),
    ctaViewEmails: t(`${NS}.sales.ctaViewEmails`),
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
  };
}

export async function getSalesPartnerCommercialLabels(
  locale: Locale,
): Promise<SalesPartnerCommercialLabels> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  return buildSalesPartnerCommercialLabels(createTranslator(dict));
}
