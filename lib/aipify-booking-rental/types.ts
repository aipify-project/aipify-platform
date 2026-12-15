/**
 * Aipify Booking + Aipify Rental — Enterprise E2E V4 shared domain types.
 * Feature owner: CUSTOMER APP (Agent 5). Independent commercial products, one Core engine.
 */

export const AIPIFY_BOOKING_PRODUCT_KEY = "aipify_booking" as const;
export const AIPIFY_RENTAL_PRODUCT_KEY = "aipify_rental" as const;

export type AipifyBookableProductKey =
  | typeof AIPIFY_BOOKING_PRODUCT_KEY
  | typeof AIPIFY_RENTAL_PRODUCT_KEY;

export const BOOKING_RENTAL_ENGINE_VERSION = "4.0.0" as const;

/** Object-capacity tiers (bookable objects / rental assets) — V6 §41/§44. */
export const CAPACITY_TIERS = [
  "solo",
  "starter",
  "professional",
  "business",
  "premium",
  "enterprise",
  "enterprise_plus",
] as const;

export type CapacityTier = (typeof CAPACITY_TIERS)[number];

export type CapacityTierBound = {
  tier: CapacityTier;
  minObjects: number;
  maxObjects: number | null; // null = quote-only Enterprise Plus
  monthlyNok: number | null;
  yearlyNok: number | null;
};

export const CAPACITY_TIER_BOUNDS: readonly CapacityTierBound[] = [
  { tier: "solo", minObjects: 1, maxObjects: 5, monthlyNok: 799, yearlyNok: 7990 },
  { tier: "starter", minObjects: 6, maxObjects: 15, monthlyNok: 1799, yearlyNok: 17990 },
  { tier: "professional", minObjects: 16, maxObjects: 30, monthlyNok: 3990, yearlyNok: 39900 },
  { tier: "business", minObjects: 31, maxObjects: 45, monthlyNok: 4990, yearlyNok: 49900 },
  { tier: "premium", minObjects: 46, maxObjects: 70, monthlyNok: 7990, yearlyNok: 79900 },
  { tier: "enterprise", minObjects: 71, maxObjects: 150, monthlyNok: 20000, yearlyNok: 200000 },
  { tier: "enterprise_plus", minObjects: 151, maxObjects: null, monthlyNok: null, yearlyNok: null },
] as const;

export type BookableObjectStatus =
  | "draft"
  | "active"
  | "blocked_maintenance"
  | "archived";

export type BookableObject = {
  objectId: string;
  tenantId: string;
  productKey: AipifyBookableProductKey;
  /** Immutable capacity identity — not listing/translation/URL. */
  canonicalResourceId: string;
  title: string;
  status: BookableObjectStatus;
  /** When true, object participates in cross-product collision locks. */
  sharedAcrossProducts: boolean;
  industryLabelKey: string | null;
};

export type ProductEntitlementState = {
  tenantId: string;
  productKey: AipifyBookableProductKey;
  tier: CapacityTier;
  active: boolean;
  maxObjects: number | null;
  /** Independent of the other product. */
  expiresAtIso: string | null;
  stripePriceId: string | null;
  stripeProductId: string | null;
};

export type ExternalPaymentStatus =
  | "none"
  | "link_issued"
  | "pending_external"
  | "paid_external"
  | "failed_external"
  | "refunded_external"
  | "disputed_external"
  | "deposit_held_external"
  | "deposit_released_external";

export type RentalLifecycleStatus =
  | "draft"
  | "requested"
  | "held"
  | "pending_approval"
  | "confirmed"
  | "handover_ready"
  | "in_use"
  | "return_due"
  | "returned"
  | "maintenance"
  | "completed"
  | "cancelled"
  | "expired"
  | "extension_conflict";

export type RentalReservation = {
  reservationId: string;
  tenantId: string;
  assetObjectId: string;
  customerRef: string;
  status: RentalLifecycleStatus;
  startUtcIso: string;
  endUtcIso: string;
  quantity: number;
  timezone: string;
  externalPaymentStatus: ExternalPaymentStatus;
  depositStatus: ExternalPaymentStatus;
  conditionChecklistComplete: boolean;
  photoEvidenceCount: number;
  maintenanceBlock: boolean;
  idempotencyKey: string;
  correlationId: string;
  createdAtIso: string;
  updatedAtIso: string;
};

/** Aipify never moves merchant rental money — status evidence only. */
export const MERCHANT_PAYMENT_POLICY = {
  aipifyCollectsMerchantFunds: false,
  aipifyInitiatesPayments: false,
  aipifyIssuesRefunds: false,
  aipifyCustodiesDeposits: false,
  stripeConnectForRentals: false,
  aipifyStripeOnlyOwnSaas: true,
} as const;
