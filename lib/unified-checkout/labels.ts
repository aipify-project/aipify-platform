/**
 * Unified checkout copy — shared public + APP.
 * Values come from locale dictionaries; English fallbacks are incomplete-work markers only.
 */

export type UnifiedCheckoutLabels = {
  modulePack: string;
  changePackage: string;
  purchaseTypeTitle: string;
  subscriptionTitle: string;
  subscriptionHint: string;
  oneTimeTitle: string;
  oneTimeHint: string;
  freeTitle: string;
  freeHint: string;
  yourDetails: string;
  emailLabel: string;
  emailPlaceholder: string;
  websiteLabel: string;
  websitePlaceholder: string;
  companyLabel: string;
  companyPlaceholder: string;
  languageLabel: string;
  orderForOrganization: string;
  priceOverview: string;
  priceExTax: string;
  taxLine: string;
  taxPending: string;
  totalInclTax: string;
  totalPending: string;
  includedTitle: string;
  orderCta: string;
  /** Shown when Stripe order is closed but workspace registration may continue. */
  continueRegistrationCta: string;
  orderPending: string;
  stripeRedirectHint: string;
  freeOrderHint: string;
  checkoutClosed: string;
  priceUnavailable: string;
  requiredMark: string;
};

const EN: UnifiedCheckoutLabels = {
  modulePack: "Module pack",
  changePackage: "Change package",
  purchaseTypeTitle: "Choose purchase type",
  subscriptionTitle: "Subscription",
  subscriptionHint: "Billed every month",
  oneTimeTitle: "One-time purchase",
  oneTimeHint: "Single payment",
  freeTitle: "Free",
  freeHint: "No payment card required",
  yourDetails: "Your details",
  emailLabel: "Work email",
  emailPlaceholder: "you@company.com",
  websiteLabel: "Website",
  websitePlaceholder: "https://",
  companyLabel: "Company name",
  companyPlaceholder: "Your company",
  languageLabel: "Language",
  orderForOrganization: "This order applies to {company}",
  priceOverview: "Price overview",
  priceExTax: "Price excl. tax",
  taxLine: "Tax",
  taxPending: "Tax is calculated when billing details are confirmed",
  totalInclTax: "Total incl. tax",
  totalPending: "Total pending tax confirmation",
  includedTitle: "Included in this package",
  orderCta: "Order",
  continueRegistrationCta: "Continue",
  orderPending: "Preparing…",
  stripeRedirectHint: "You continue to secure Stripe payment on the next step.",
  freeOrderHint: "Continue to create your free workspace — no card required.",
  checkoutClosed: "Ordering is not available yet for this package.",
  priceUnavailable: "Price unavailable",
  requiredMark: "*",
};

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/** Merge dictionary section `unifiedCheckout` over English baseline. */
export function buildUnifiedCheckoutLabels(section: unknown): UnifiedCheckoutLabels {
  const s = section && typeof section === "object" ? (section as Record<string, unknown>) : {};
  return {
    modulePack: asString(s.modulePack, EN.modulePack),
    changePackage: asString(s.changePackage, EN.changePackage),
    purchaseTypeTitle: asString(s.purchaseTypeTitle, EN.purchaseTypeTitle),
    subscriptionTitle: asString(s.subscriptionTitle, EN.subscriptionTitle),
    subscriptionHint: asString(s.subscriptionHint, EN.subscriptionHint),
    oneTimeTitle: asString(s.oneTimeTitle, EN.oneTimeTitle),
    oneTimeHint: asString(s.oneTimeHint, EN.oneTimeHint),
    freeTitle: asString(s.freeTitle, EN.freeTitle),
    freeHint: asString(s.freeHint, EN.freeHint),
    yourDetails: asString(s.yourDetails, EN.yourDetails),
    emailLabel: asString(s.emailLabel, EN.emailLabel),
    emailPlaceholder: asString(s.emailPlaceholder, EN.emailPlaceholder),
    websiteLabel: asString(s.websiteLabel, EN.websiteLabel),
    websitePlaceholder: asString(s.websitePlaceholder, EN.websitePlaceholder),
    companyLabel: asString(s.companyLabel, EN.companyLabel),
    companyPlaceholder: asString(s.companyPlaceholder, EN.companyPlaceholder),
    languageLabel: asString(s.languageLabel, EN.languageLabel),
    orderForOrganization: asString(s.orderForOrganization, EN.orderForOrganization),
    priceOverview: asString(s.priceOverview, EN.priceOverview),
    priceExTax: asString(s.priceExTax, EN.priceExTax),
    taxLine: asString(s.taxLine, EN.taxLine),
    taxPending: asString(s.taxPending, EN.taxPending),
    totalInclTax: asString(s.totalInclTax, EN.totalInclTax),
    totalPending: asString(s.totalPending, EN.totalPending),
    includedTitle: asString(s.includedTitle, EN.includedTitle),
    orderCta: asString(s.orderCta, EN.orderCta),
    continueRegistrationCta: asString(s.continueRegistrationCta, EN.continueRegistrationCta),
    orderPending: asString(s.orderPending, EN.orderPending),
    stripeRedirectHint: asString(s.stripeRedirectHint, EN.stripeRedirectHint),
    freeOrderHint: asString(s.freeOrderHint, EN.freeOrderHint),
    checkoutClosed: asString(s.checkoutClosed, EN.checkoutClosed),
    priceUnavailable: asString(s.priceUnavailable, EN.priceUnavailable),
    requiredMark: asString(s.requiredMark, EN.requiredMark),
  };
}

export const UNIFIED_CHECKOUT_LABELS_EN = EN;
