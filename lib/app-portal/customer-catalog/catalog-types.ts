/**
 * Leaf types for customer catalog read models (no imports from model/sealed modules).
 */

export type CatalogInterval = "month" | "year" | "one_time";

export type CatalogProductState =
  | "active"
  | "not_licensed"
  | "unknown"
  | "coming_later";

export type CatalogTaxSemantics = "unknown" | "inclusive" | "exclusive";

export type CatalogPlanPrice = {
  amount: number;
  currency: string;
  interval: CatalogInterval;
  tax: CatalogTaxSemantics;
};

export type CatalogPrice = {
  amount: number;
  currency: string;
  interval: CatalogInterval;
  /** Server-published offer id for commerce checkout. Never a raw Stripe price. */
  offerId?: string;
  variantKey?: string;
  tax?: CatalogTaxSemantics;
};

export type CatalogDisplayPlan = {
  id: string;
  label: string;
  quota: string | null;
  quotaKind: "lifetime_total" | "monthly_renewing" | "annual_pool" | "unit_count" | "none";
  annualRenewsQuotaMonthly: boolean;
  prices: CatalogPlanPrice[];
  /** Sealed manifest featured tier (e.g. Storage 25 GB) — display only. */
  featured?: boolean;
};

export type CatalogFamilyTitleKey =
  | "kompisWeb"
  | "kompisBedrift"
  | "salesPartner"
  | "designPack"
  | "aipifyBooking"
  | "aipifyRental"
  | "aipifyStorage"
  | "faqSpacePack"
  | "productSpacePack"
  | "extraDomain"
  | "extraEmployee";

export type CatalogProduct = {
  id: string;
  categoryId: string;
  titleKey: CatalogFamilyTitleKey | null;
  title: string | null;
  descriptionKey: CatalogFamilyTitleKey | null;
  description: string | null;
  imagePath: string | null;
  iconId?: string | null;
  approvedMedia?: { src: string; alt: string };
  plans?: CatalogDisplayPlan[];
  currentPlanId?: string | null;
  capacity?: { used: number; total: number };
  state: CatalogProductState;
  lifetime: boolean;
  prices: CatalogPrice[];
  features: string[];
  dependsOnProductKeys: string[];
  openHref: string | null;
  checkoutEnabled: boolean;
};