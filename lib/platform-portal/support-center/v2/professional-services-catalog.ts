/**
 * Support Center V2 — Professional Services catalog (Product Center category).
 * Owner accepted the principle; economic activation / Stripe products require
 * a separate YES. Agent 1 owns price/order/payment; Agent 3 owns support + access.
 *
 * Never publish live paid products from this module. Never invent checkout CTAs
 * when ordering is unavailable — return honest status instead.
 */

export const PROFESSIONAL_SERVICES_CATEGORY_KEY = "professional_services" as const;

export const PROFESSIONAL_SERVICES_CHECKOUT_LIVE = false as const;
export const PROFESSIONAL_SERVICES_STRIPE_PRODUCTS_PUBLISHED = false as const;

/** Proposed list prices incl. VAT — planning only until Agent 1 YES. */
export type ProfessionalServiceOfferDraft = {
  id: string;
  nameKey: string;
  descriptionKey: string;
  pricingModel: "fixed" | "from" | "hourly" | "quote";
  /** Minor units in NOK — display only when published. */
  amountMinorNok: number | null;
  currency: "NOK";
  includesVat: true;
  published: false;
};

export const PROFESSIONAL_SERVICE_OFFER_DRAFTS: readonly ProfessionalServiceOfferDraft[] = [
  {
    id: "kompis_web_standard_one_site",
    nameKey: "supportCenter.v2.services.kompisWebStandard.name",
    descriptionKey: "supportCenter.v2.services.kompisWebStandard.description",
    pricingModel: "fixed",
    amountMinorNok: 990_00,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
  {
    id: "kompis_web_extended",
    nameKey: "supportCenter.v2.services.kompisWebExtended.name",
    descriptionKey: "supportCenter.v2.services.kompisWebExtended.description",
    pricingModel: "from",
    amountMinorNok: 1_990_00,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
  {
    id: "consulting_hourly",
    nameKey: "supportCenter.v2.services.consultingHourly.name",
    descriptionKey: "supportCenter.v2.services.consultingHourly.description",
    pricingModel: "hourly",
    amountMinorNok: 1_290_00,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
  {
    id: "kompis_bedrift_startup",
    nameKey: "supportCenter.v2.services.kompisBedriftStartup.name",
    descriptionKey: "supportCenter.v2.services.kompisBedriftStartup.description",
    pricingModel: "from",
    amountMinorNok: 2_990_00,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
  {
    id: "sales_partner_startup",
    nameKey: "supportCenter.v2.services.salesPartnerStartup.name",
    descriptionKey: "supportCenter.v2.services.salesPartnerStartup.description",
    pricingModel: "from",
    amountMinorNok: 1_990_00,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
  {
    id: "special_integration_training",
    nameKey: "supportCenter.v2.services.specialIntegration.name",
    descriptionKey: "supportCenter.v2.services.specialIntegration.description",
    pricingModel: "quote",
    amountMinorNok: null,
    currency: "NOK",
    includesVat: true,
    published: false,
  },
] as const;

export type ProfessionalServicesCatalogStatus =
  | {
      liveCheckout: false;
      publishedOffers: [];
      drafts: readonly ProfessionalServiceOfferDraft[];
      statusCode: "catalog_prepared_not_published";
      message: string;
    };

export function getProfessionalServicesCatalogStatus(): ProfessionalServicesCatalogStatus {
  return {
    liveCheckout: false,
    publishedOffers: [],
    drafts: PROFESSIONAL_SERVICE_OFFER_DRAFTS,
    statusCode: "catalog_prepared_not_published",
    message:
      "Professional Services offers are prepared for Product Center. Checkout and Stripe products stay off until a separate owner YES with Agent 1.",
  };
}

/** Paid work must never start from unpaid / refunded / cancelled order states. */
export const PROFESSIONAL_SERVICE_WORK_BLOCKED_ORDER_STATES = [
  "unpaid",
  "payment_incomplete",
  "refunded",
  "cancelled",
  "draft_quote",
] as const;

export function mayStartProfessionalServiceWork(input: {
  orderState: string | null | undefined;
  checkoutLive?: boolean;
}): { allowed: false; reason: string } {
  if (!(input.checkoutLive ?? PROFESSIONAL_SERVICES_CHECKOUT_LIVE)) {
    return {
      allowed: false,
      reason: "Professional Services checkout is not activated.",
    };
  }
  const state = String(input.orderState ?? "").trim();
  if (
    (PROFESSIONAL_SERVICE_WORK_BLOCKED_ORDER_STATES as readonly string[]).includes(
      state,
    )
  ) {
    return {
      allowed: false,
      reason: "Paid work cannot start from this order state.",
    };
  }
  return {
    allowed: false,
    reason: "Authoritative paid-order confirmation is required before work starts.",
  };
}
