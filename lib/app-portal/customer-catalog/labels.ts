import type { Translator } from "@/lib/i18n/translate";

const NS = "customerApp.customerCatalog";

/** Real benefit strings only — drop missing keys, raw key echoes, and empty filler slots. */
function collectBenefits(pick: (key: string) => string, prefix: string, max: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= max; i += 1) {
    const item = pick(`${prefix}${i}`).trim();
    if (!item) continue;
    if (item.startsWith("customerApp.")) continue;
    if (new RegExp(`^${prefix}\\d+$`, "i").test(item)) continue;
    if (/benefit\s*\d+$/i.test(item)) continue;
    out.push(item);
  }
  return out;
}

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
  /** Seller catalog deep-link return — shared product presentation without purchase. */
  backToSellerProducts: string;
  /** Seller context pricing note — informational only, no buy CTA. */
  sellerPricingNote: string;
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
  stateAvailable: string;
  stateLifetime: string;
  stateNotLicensed: string;
  statePaused: string;
  stateExpired: string;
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
  /** Single purchase CTA — Bestill nå / Order now (interval selected separately). */
  orderNow: string;
  /** Bestill Nå - År / Order now — yearly (legacy dual-CTA; prefer orderNow). */
  orderNowYear: string;
  /** Bestill Nå - Måned / Order now — monthly (legacy dual-CTA; prefer orderNow). */
  orderNowMonth: string;
  packageColumn: string;
  capacityColumn: string;
  priceColumn: string;
  annualSavingsColumn: string;
  /** Template with `{amount}` — selected package total before checkout. */
  orderTotal: string;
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
    backToSellerProducts: pick("backToSellerProducts"),
    sellerPricingNote: pick("sellerPricingNote"),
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
    kompisWebBenefits: collectBenefits(pick, "kompisWebBenefit", 8),
    kompisBedriftTitle: pick("kompisBedriftTitle"),
    kompisBedriftDescription: pick("kompisBedriftDescription"),
    kompisBedriftBenefits: collectBenefits(pick, "kompisBedriftBenefit", 8),
    salesPartnerTitle: pick("salesPartnerTitle"),
    salesPartnerDescription: pick("salesPartnerDescription"),
    salesPartnerBenefits: collectBenefits(pick, "salesPartnerBenefit", 9),
    designPackTitle: pick("designPackTitle"),
    designPackDescription: pick("designPackDescription"),
    designPackBenefits: collectBenefits(pick, "designPackBenefit", 8),
    aipifyBookingTitle: pick("aipifyBookingTitle"),
    aipifyBookingDescription: pick("aipifyBookingDescription"),
    aipifyBookingBenefits: collectBenefits(pick, "aipifyBookingBenefit", 8),
    aipifyRentalTitle: pick("aipifyRentalTitle"),
    aipifyRentalDescription: pick("aipifyRentalDescription"),
    aipifyRentalBenefits: collectBenefits(pick, "aipifyRentalBenefit", 8),
    aipifyStorageTitle: pick("aipifyStorageTitle"),
    aipifyStorageDescription: pick("aipifyStorageDescription"),
    aipifyStorageBenefits: collectBenefits(pick, "aipifyStorageBenefit", 8),
    faqSpacePackTitle: pick("faqSpacePackTitle"),
    faqSpacePackDescription: pick("faqSpacePackDescription"),
    faqSpacePackBenefits: collectBenefits(pick, "faqSpacePackBenefit", 8),
    productSpacePackTitle: pick("productSpacePackTitle"),
    productSpacePackDescription: pick("productSpacePackDescription"),
    productSpacePackBenefits: collectBenefits(pick, "productSpacePackBenefit", 8),
    extraDomainTitle: pick("extraDomainTitle"),
    extraDomainDescription: pick("extraDomainDescription"),
    extraDomainBenefits: collectBenefits(pick, "extraDomainBenefit", 8),
    extraEmployeeTitle: pick("extraEmployeeTitle"),
    extraEmployeeDescription: pick("extraEmployeeDescription"),
    extraEmployeeBenefits: collectBenefits(pick, "extraEmployeeBenefit", 8),
    oneTime: pick("oneTime"),
    perWebsite: pick("perWebsite"),
    productInfo: pick("productInfo"),
    seeDesignPack: pick("seeDesignPack"),
    seePricesAndInfo: pick("seePricesAndInfo"),
    stateActive: pick("stateActive"),
    stateAvailable: pick("stateAvailable"),
    stateLifetime: pick("stateLifetime"),
    stateNotLicensed: pick("stateNotLicensed"),
    statePaused: pick("statePaused"),
    stateExpired: pick("stateExpired"),
    stateUnknown: pick("stateUnknown"),
    stateComingLater: pick("stateComingLater"),
    priceUnavailable: pick("priceUnavailable"),
    purchaseClosed: pick("purchaseClosed"),
    quotePlan: pick("quotePlan"),
    quotePrice: pick("quotePrice"),
    contactUsCta: pick("contactUsCta"),
    startPurchase: pick("startPurchase"),
    orderNow: pick("orderNow"),
    orderNowYear: pick("orderNowYear"),
    orderNowMonth: pick("orderNowMonth"),
    packageColumn: pick("packageColumn"),
    capacityColumn: pick("capacityColumn"),
    priceColumn: pick("priceColumn"),
    annualSavingsColumn: pick("annualSavingsColumn"),
    orderTotal: pick("orderTotal"),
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
