/**
 * Marketplace readiness — provider-scoped catalog read contracts only.
 *
 * Not an implementation. Does not activate Marketplace, provider onboarding,
 * cross-company payouts, payment routing, or third-party sales.
 *
 * Future Marketplace assignment must reuse these boundaries against Core
 * tenant / product ownership — never invent a parallel catalog schema.
 */

/** Stable initial provider — Aipify Group AS product owner, not a hardcoded global assumption in UI. */
export const AIPIFY_CATALOG_PROVIDER_ID = "aipify" as const;

export type CatalogActorRole =
  | "product_owner"
  | "selling_organization"
  | "individual_seller"
  | "customer"
  | "commission_payer";

/**
 * Separates marketplace parties. Do not collapse seller identity into APP ownership
 * or assume the product owner is always the commission payer.
 */
export type MarketplacePartyScope = {
  productOwnerProviderId: string;
  sellingOrganizationId: string | null;
  individualSellerId: string | null;
  customerOrganizationId: string | null;
  commissionPayerProviderId: string | null;
};

export type CatalogPublicationState =
  | "draft"
  | "published"
  | "unpublished"
  | "closed";

export type CatalogAvailabilityState =
  | "available"
  | "coming_soon"
  | "restricted"
  | "unavailable";

/**
 * Four independent gates — never treat publication as purchase or seller eligibility.
 */
export type ProviderOfferEligibilityFlags = {
  publication: CatalogPublicationState;
  availability: CatalogAvailabilityState;
  customerPurchaseEligible: boolean;
  sellerEligible: boolean;
};

export type ProviderScopedCatalogOfferRef = {
  providerId: string;
  productKey: string;
  variantId: string;
  interval: "month" | "year" | "one_time" | null;
  currency: string | null;
  assetRef: string | null;
  localizationLocale: string | null;
  certificationRequired: boolean;
  eligibility: ProviderOfferEligibilityFlags;
};

/**
 * Read contract for seller / APP / Grow consumers. Provider-scoped so future
 * Marketplace offers can share the same shape without activating Marketplace now.
 */
export type ProviderScopedCatalogReadContract = {
  contractId: "aipify.catalog.provider_scoped.read.v1";
  /** Defaults to Aipify as the initial provider when Core does not yet emit providerId. */
  defaultProviderId: typeof AIPIFY_CATALOG_PROVIDER_ID;
  parties: MarketplacePartyScope;
  offers: ProviderScopedCatalogOfferRef[];
  /**
   * Explicit non-goals for this readiness surface.
   * Marketplace UI / onboarding / payouts remain a separate owner-approved job.
   */
  marketplaceActivation: false;
  crossTenantDisclosureForbidden: true;
};

export const MARKETPLACE_READINESS_PREREQUISITES = [
  "Reuse Core tenant + product ownership boundaries — no parallel catalog schema without approval.",
  "Scope offers by providerId; Aipify is the initial provider, not a global UI hardcode.",
  "Keep product owner, selling organization, individual seller, customer, and commission payer separate.",
  "Never disclose unpublished products, private pricing, customer data, or seller financials across tenants.",
  "Commission policies for third-party providers must be provider/offer scoped — not assumed identical to Aipify.",
  "Marketplace business model, fees, approval workflow, and settlement remain unapproved.",
] as const;

export function emptyProviderScopedCatalogRead(
  parties: MarketplacePartyScope,
): ProviderScopedCatalogReadContract {
  return {
    contractId: "aipify.catalog.provider_scoped.read.v1",
    defaultProviderId: AIPIFY_CATALOG_PROVIDER_ID,
    parties,
    offers: [],
    marketplaceActivation: false,
    crossTenantDisclosureForbidden: true,
  };
}

/** Map a Core product key into a provider-scoped offer stub (read-only readiness). */
export function toProviderScopedOfferRef(input: {
  providerId?: string | null;
  productKey: string;
  variantId: string;
  interval: "month" | "year" | "one_time" | null;
  currency: string | null;
  assetRef?: string | null;
  localizationLocale?: string | null;
  certificationRequired?: boolean;
  publication: CatalogPublicationState;
  availability: CatalogAvailabilityState;
  customerPurchaseEligible: boolean;
  sellerEligible: boolean;
}): ProviderScopedCatalogOfferRef {
  return {
    providerId: (input.providerId?.trim() || AIPIFY_CATALOG_PROVIDER_ID),
    productKey: input.productKey,
    variantId: input.variantId,
    interval: input.interval,
    currency: input.currency,
    assetRef: input.assetRef ?? null,
    localizationLocale: input.localizationLocale ?? null,
    certificationRequired: Boolean(input.certificationRequired),
    eligibility: {
      publication: input.publication,
      availability: input.availability,
      customerPurchaseEligible: input.customerPurchaseEligible,
      sellerEligible: input.sellerEligible,
    },
  };
}
