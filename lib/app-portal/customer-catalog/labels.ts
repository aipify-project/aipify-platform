import type { Translator } from "@/lib/i18n/translate";

const NS = "customerApp.customerCatalog";

export type CustomerCatalogLabels = {
  eyebrow: string;
  title: string;
  description: string;
  categoriesLabel: string;
  mine: string;
  overview: string;
  integrations: string;
  security: string;
  faq: string;
  backToStore: string;
  unavailableDetails: string;
  contactSupport: string;
  retry: string;
  capacityUsed: string;
  currentPlan: string;
  featuredPlan: string;
  alreadyOwned: string;
  quotaTotal: string;
  quotaMonthly: string;
  taxInclusive: string;
  all: string;
  kompis: string;
  salesGrowth: string;
  bookingRental: string;
  voice: string;
  addons: string;
  otherCategory: string;
  requiresProduct: string;
  kompisWebTitle: string;
  kompisWebDescription: string;
  kompisWebBenefits: string[];
  kompisBedriftTitle: string;
  kompisBedriftDescription: string;
  kompisBedriftBenefits: string[];
  salesPartnerTitle: string;
  salesPartnerDescription: string;
  /** Published Sales Partner benefits when Core locale media has none yet. */
  salesPartnerBenefits: string[];
  designPackTitle: string;
  designPackDescription: string;
  designPackBenefits: string[];
  aipifyBookingTitle: string;
  aipifyBookingDescription: string;
  aipifyBookingBenefits: string[];
  aipifyRentalTitle: string;
  aipifyRentalDescription: string;
  aipifyRentalBenefits: string[];
  aipifyStorageTitle: string;
  aipifyStorageDescription: string;
  aipifyStorageBenefits: string[];
  faqSpacePackTitle: string;
  faqSpacePackDescription: string;
  faqSpacePackBenefits: string[];
  productSpacePackTitle: string;
  productSpacePackDescription: string;
  productSpacePackBenefits: string[];
  extraDomainTitle: string;
  extraDomainDescription: string;
  extraDomainBenefits: string[];
  extraEmployeeTitle: string;
  extraEmployeeDescription: string;
  extraEmployeeBenefits: string[];
  oneTime: string;
  perWebsite: string;
  productInfo: string;
  seeDesignPack: string;
  seePricesAndInfo: string;
  stateActive: string;
  stateLifetime: string;
  stateNotLicensed: string;
  stateUnknown: string;
  stateComingLater: string;
  priceUnavailable: string;
  purchaseClosed: string;
  /** Display-only quote / custom tier label (e.g. Custom). */
  quotePlan: string;
  /** Quote tier price line (e.g. On request / Etter avtale). */
  quotePrice: string;
  /** Single CTA for quote tiers. */
  contactUsCta: string;
  startPurchase: string;
  /** Bestill Nå - År / Order now — yearly */
  orderNowYear: string;
  /** Bestill Nå - Måned / Order now — monthly */
  orderNowMonth: string;
  purchasePending: string;
  purchaseError: string;
  openProduct: string;
  manageProduct: string;
  monthly: string;
  yearly: string;
  /** Template with `{amount}` — shown on annual plan cards when year &lt; 12× month. */
  annualSavings: string;
  perMonth: string;
  perYear: string;
  pricingHeading: string;
  intervalLabel: string;
  includedHeading: string;
  seeAllFeatures: string;
  hideFeatures: string;
  billingUnavailable: string;
  exploreLink: string;
  emptyTitle: string;
  emptyDescription: string;
  taxExclusive: string;
  selectPlan: string;
  orderSummary: string;
  acceptTerms: string;
  termsLinkLabel: string;
  continueToPayment: string;
  closePurchase: string;
  purchaseDialogTitle: string;
  noCommitment: string;
  integrationsBody: string;
  securityBody: string;
  faqIntro: string;
  faqPurchaseQ: string;
  faqPurchaseA: string;
  faqSupportQ: string;
  faqSupportA: string;
  askKompis: string;
  priceFrom: string;
  /** Primary store card CTA — “Se produkt og priser”. */
  seeProductAndPrices: string;
  gettingStartedHeading: string;
  quantityLabel: string;
  quantitySubtotal: string;
  upgradeSuggestion: string;
};

export function buildCustomerCatalogLabels(t: Translator): CustomerCatalogLabels {
  const pick = (key: string) => t(`${NS}.${key}`);
  return {
    eyebrow: pick("eyebrow"),
    title: pick("title"),
    description: pick("description"),
    categoriesLabel: pick("categoriesLabel"),
    mine: pick("mine"),
    overview: pick("overview"),
    integrations: pick("integrations"),
    security: pick("security"),
    faq: pick("faq"),
    backToStore: pick("backToStore"),
    unavailableDetails: pick("unavailableDetails"),
    contactSupport: pick("contactSupport"),
    retry: pick("retry"),
    capacityUsed: pick("capacityUsed"),
    currentPlan: pick("currentPlan"),
    featuredPlan: pick("featuredPlan"),
    alreadyOwned: pick("alreadyOwned"),
    quotaTotal: pick("quotaTotal"),
    quotaMonthly: pick("quotaMonthly"),
    taxInclusive: pick("taxInclusive"),
    all: pick("all"),
    kompis: pick("kompis"),
    salesGrowth: pick("salesGrowth"),
    bookingRental: pick("bookingRental"),
    voice: pick("voice"),
    addons: pick("addons"),
    otherCategory: pick("otherCategory"),
    requiresProduct: pick("requiresProduct"),
    kompisWebTitle: pick("kompisWebTitle"),
    kompisWebDescription: pick("kompisWebDescription"),
    kompisWebBenefits: Array.from({ length: 8 }, (_, i) => pick(`kompisWebBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    kompisBedriftTitle: pick("kompisBedriftTitle"),
    kompisBedriftDescription: pick("kompisBedriftDescription"),
    kompisBedriftBenefits: Array.from({ length: 8 }, (_, i) => pick(`kompisBedriftBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    salesPartnerTitle: pick("salesPartnerTitle"),
    salesPartnerDescription: pick("salesPartnerDescription"),
    salesPartnerBenefits: Array.from({ length: 9 }, (_, i) => pick(`salesPartnerBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    designPackTitle: pick("designPackTitle"),
    designPackDescription: pick("designPackDescription"),
    designPackBenefits: Array.from({ length: 8 }, (_, i) => pick(`designPackBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    aipifyBookingTitle: pick("aipifyBookingTitle"),
    aipifyBookingDescription: pick("aipifyBookingDescription"),
    aipifyBookingBenefits: Array.from({ length: 8 }, (_, i) => pick(`aipifyBookingBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    aipifyRentalTitle: pick("aipifyRentalTitle"),
    aipifyRentalDescription: pick("aipifyRentalDescription"),
    aipifyRentalBenefits: Array.from({ length: 8 }, (_, i) => pick(`aipifyRentalBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    aipifyStorageTitle: pick("aipifyStorageTitle"),
    aipifyStorageDescription: pick("aipifyStorageDescription"),
    aipifyStorageBenefits: Array.from({ length: 8 }, (_, i) => pick(`aipifyStorageBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    faqSpacePackTitle: pick("faqSpacePackTitle"),
    faqSpacePackDescription: pick("faqSpacePackDescription"),
    faqSpacePackBenefits: Array.from({ length: 8 }, (_, i) => pick(`faqSpacePackBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    productSpacePackTitle: pick("productSpacePackTitle"),
    productSpacePackDescription: pick("productSpacePackDescription"),
    productSpacePackBenefits: Array.from({ length: 8 }, (_, i) => pick(`productSpacePackBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    extraDomainTitle: pick("extraDomainTitle"),
    extraDomainDescription: pick("extraDomainDescription"),
    extraDomainBenefits: Array.from({ length: 8 }, (_, i) => pick(`extraDomainBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    extraEmployeeTitle: pick("extraEmployeeTitle"),
    extraEmployeeDescription: pick("extraEmployeeDescription"),
    extraEmployeeBenefits: Array.from({ length: 8 }, (_, i) => pick(`extraEmployeeBenefit${i + 1}`)).filter((item) => item && !item.startsWith("customerApp.")),
    oneTime: pick("oneTime"),
    perWebsite: pick("perWebsite"),
    productInfo: pick("productInfo"),
    seeDesignPack: pick("seeDesignPack"),
    seePricesAndInfo: pick("seePricesAndInfo"),
    stateActive: pick("stateActive"),
    stateLifetime: pick("stateLifetime"),
    stateNotLicensed: pick("stateNotLicensed"),
    stateUnknown: pick("stateUnknown"),
    stateComingLater: pick("stateComingLater"),
    priceUnavailable: pick("priceUnavailable"),
    purchaseClosed: pick("purchaseClosed"),
    quotePlan: pick("quotePlan"),
    quotePrice: pick("quotePrice"),
    contactUsCta: pick("contactUsCta"),
    startPurchase: pick("startPurchase"),
    orderNowYear: pick("orderNowYear"),
    orderNowMonth: pick("orderNowMonth"),
    purchasePending: pick("purchasePending"),
    purchaseError: pick("purchaseError"),
    openProduct: pick("openProduct"),
    manageProduct: pick("manageProduct"),
    monthly: pick("monthly"),
    yearly: pick("yearly"),
    annualSavings: pick("annualSavings"),
    perMonth: pick("perMonth"),
    perYear: pick("perYear"),
    pricingHeading: pick("pricingHeading"),
    intervalLabel: pick("intervalLabel"),
    includedHeading: pick("includedHeading"),
    seeAllFeatures: pick("seeAllFeatures"),
    hideFeatures: pick("hideFeatures"),
    billingUnavailable: pick("billingUnavailable"),
    exploreLink: pick("exploreLink"),
    emptyTitle: pick("emptyTitle"),
    emptyDescription: pick("emptyDescription"),
    taxExclusive: pick("taxExclusive"),
    selectPlan: pick("selectPlan"),
    orderSummary: pick("orderSummary"),
    acceptTerms: pick("acceptTerms"),
    termsLinkLabel: pick("termsLinkLabel"),
    continueToPayment: pick("continueToPayment"),
    closePurchase: pick("closePurchase"),
    purchaseDialogTitle: pick("purchaseDialogTitle"),
    noCommitment: pick("noCommitment"),
    integrationsBody: pick("integrationsBody"),
    securityBody: pick("securityBody"),
    faqIntro: pick("faqIntro"),
    faqPurchaseQ: pick("faqPurchaseQ"),
    faqPurchaseA: pick("faqPurchaseA"),
    faqSupportQ: pick("faqSupportQ"),
    faqSupportA: pick("faqSupportA"),
    askKompis: pick("askKompis"),
    priceFrom: pick("priceFrom"),
    seeProductAndPrices: pick("seeProductAndPrices"),
    gettingStartedHeading: pick("gettingStartedHeading"),
    quantityLabel: pick("quantityLabel"),
    quantitySubtotal: pick("quantitySubtotal"),
    upgradeSuggestion: pick("upgradeSuggestion"),
  };
}
