/**
 * Typed read-contract Agent 1 → Agent 2 for APP commercial presentation.
 * Agent 2 owns UI; Agent 1 owns Core/product truth projected through these fields.
 * Never invent money, capacity, renewal, or portal readiness.
 *
 * Contract v2: agreement duration ≠ product capacity package.
 * Lifetime duration must never imply unlimited capacity.
 */

import {
  CORE_PLAN_CAPACITY_SNAPSHOT,
  KOMPIS_BASE_PRODUCT_PACKAGE,
  PRODUCT_CAPACITY_AUTHORITY,
  type AgreementDurationKey,
  type ProductCapacityPackageKey,
} from "./product-capacity-authority";
import { AGENT1_VERIFIED_PAYMENT_CONTRACT_ID } from "@/lib/sales-partner-commercial-product/agent1-verified-payment-contract";

export const AGENT2_COMMERCIAL_READ_CONTRACT_ID =
  "agent2_commercial_subscription_read_v2" as const;

export type CommercialVerificationStatus =
  | "verified"
  | "unverified"
  | "unavailable"
  | "loading";

export type CommercialPortalReadiness =
  | { ready: true; source: "payment_profile" | "payment_events" }
  | {
      ready: false;
      reason:
        | "unauthorized"
        | "tenant_required"
        | "stripe_customer_missing"
        | "payment_profile_unbound"
        | "stripe_not_configured"
        | "portal_session_failed"
        | "read_failed";
    };

export type CommercialMoneyAmount = {
  amountMinor: number | null;
  amountMajor: number | null;
  currency: string | null;
  verified: boolean;
};

export type CommercialPeriod = {
  currentPeriodStartIso: string | null;
  currentPeriodEndIso: string | null;
  nextRenewalIso: string | null;
  /** True when agreementDuration is lifetime — nextRenewalIso must stay null. */
  isLifetimeDuration: boolean;
};

export type CommercialEntitlementCapacity = {
  users: { used: number | null; max: number | null; verified: boolean; overCapacity: boolean | null };
  installations: {
    used: number | null;
    max: number | null;
    verified: boolean;
    overCapacity: boolean | null;
  };
  domains: { used: number | null; max: number | null; verified: boolean; overCapacity: boolean | null };
  unknownIsNotZero: true;
  /** Over-capacity must never auto-lock or delete users/installs. */
  lockoutOnOverCapacity: false;
};

export type CommercialProductSpecificEntitlement = {
  productKey: string;
  displayName: string | null;
  /** e.g. sales_partner sellers — separate from APP user/install package. */
  capacity: { used: number | null; max: number | null; unit: string; verified: boolean };
  agreementDuration: AgreementDurationKey;
  billingInterval: "month" | "year" | "lifetime" | "one_time" | null;
  separateFromAppPackage: true;
};

export type CommercialInvoiceReceiptRef = {
  invoiceId: string;
  number: string | null;
  status: string | null;
  amount: CommercialMoneyAmount;
  paidAtIso: string | null;
  period: CommercialPeriod | null;
  productName: string | null;
  primaryDocumentKind: "receipt" | "hosted" | "invoice" | "pdf" | null;
  secondaryInvoiceDocumentAvailable: boolean;
};

export type CommercialInvoiceProfileRead = {
  quality: "registered" | "partial" | "needs_verification" | "not_registered" | "unavailable";
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  source: "payment_profile" | "registration" | "stripe_checkout_customer_details" | "none";
  placeholderSuppressed: boolean;
  /** Fields still missing for a complete legal billing profile. */
  missingFields: Array<"street" | "postalCode" | "city" | "country">;
  /**
   * True only when quality=registered (complete street+postal+city+country).
   * Partial Stripe checkout (e.g. 5008/NO) must stay false — Agent 2 must not
   * present partial as a verified legal invoice profile.
   */
  isCompleteLegalBillingProfile: boolean;
};

export type Agent2CommercialReadModel = {
  contractId: typeof AGENT2_COMMERCIAL_READ_CONTRACT_ID;
  /** Duration of the APP agreement (lifetime vs monthly…) — not a capacity package. */
  agreementDuration: AgreementDurationKey;
  /**
   * Product package that owns numeric capacity.
   * Kompis base = starter (1/1/1). Never derived as unlimited from lifetime duration.
   */
  productCapacityPackage: ProductCapacityPackageKey;
  productPlan: {
    planKey: string | null;
    planDisplayName: string | null;
    capacityAuthority: typeof PRODUCT_CAPACITY_AUTHORITY.coreTable;
    lifetimeDoesNotImplyUnlimited: true;
  };
  price: CommercialMoneyAmount & { interval: "month" | "year" | "lifetime" | "one_time" | null };
  period: CommercialPeriod;
  siblingAgreements: Array<{
    productKey: string | null;
    agreementDuration: AgreementDurationKey;
    productName: string | null;
    price: CommercialMoneyAmount;
    period: CommercialPeriod;
  }>;
  licenseEntitlements: CommercialEntitlementCapacity;
  /** Product-specific lanes (Sales Partner sellers, add-ons). */
  productSpecificEntitlements: CommercialProductSpecificEntitlement[];
  invoices: CommercialInvoiceReceiptRef[];
  portal: CommercialPortalReadiness;
  invoiceProfile: CommercialInvoiceProfileRead;
  verification: {
    overall: CommercialVerificationStatus;
    stripeSubscription: CommercialVerificationStatus;
    invoiceProjection: CommercialVerificationStatus;
    capacity: CommercialVerificationStatus;
    invoiceAddress: CommercialVerificationStatus;
  };
  merchantVerifiedPaymentContractId: typeof AGENT1_VERIFIED_PAYMENT_CONTRACT_ID;
  fixedCosts: CommercialMoneyAmount | null;
  outstanding: CommercialMoneyAmount | null;
  upcomingPayment: CommercialMoneyAmount | null;
};

export const KOMPIS_BASE_PACKAGE_CAPACITY = {
  packageKey: KOMPIS_BASE_PRODUCT_PACKAGE,
  users: CORE_PLAN_CAPACITY_SNAPSHOT.starter.max_users,
  installations: CORE_PLAN_CAPACITY_SNAPSHOT.starter.max_installations,
  domains: CORE_PLAN_CAPACITY_SNAPSHOT.starter.max_domains,
  source: "public.plans.starter + PRODUCT_CAPACITY_AUTHORITY",
} as const;

export const BUSINESS_PACKAGE_CAPACITY_SOURCE = {
  packageKey: "business" as const,
  users: CORE_PLAN_CAPACITY_SNAPSHOT.business.max_users,
  installations: CORE_PLAN_CAPACITY_SNAPSHOT.business.max_installations,
  domains: CORE_PLAN_CAPACITY_SNAPSHOT.business.max_domains,
  coreSeedMigration: "supabase/migrations/20260610290000_license_domain_foundation.sql",
} as const;

/** Sales Partner Starter — separate product capacity (sellers), not APP users. */
export const SALES_PARTNER_STARTER_SELLER_CAPACITY = {
  productKey: "sales_partner_commercial",
  licenseLevelKey: "starter",
  maxActiveSellers: 10,
  separateFromAppPackage: true as const,
} as const;

export const AGENT2_COMMERCIAL_READ_RULES = {
  agreementDurationSeparateFromProductCapacity: true,
  lifetimeDoesNotImplyUnlimitedCapacity: true,
  kompisBaseIsStarter_1_1_1: true,
  separateLifetimeFromMonthlyRenewal: true,
  currencyPerAgreement: true,
  fixedOutstandingUpcomingAreSeparateFields: true,
  countsShowZeroNotDash: true,
  moneyZerosShowLocaleWithCurrency: true,
  percentsTwoDecimals: true,
  unverifiedMarkedClearly: true,
  overCapacityNoLockoutNoDelete: true,
  salesPartnerSellersSeparate: true,
  noParallelMerchantLedger: true,
  keepBothStripeDestinations: true,
  noAppHardcodedTenantCapacity: true,
  capacityAuthorityTable: PRODUCT_CAPACITY_AUTHORITY.coreTable,
} as const;

export function emptyAgent2CommercialReadModel(
  verification: CommercialVerificationStatus = "unavailable",
): Agent2CommercialReadModel {
  return {
    contractId: AGENT2_COMMERCIAL_READ_CONTRACT_ID,
    agreementDuration: "unknown",
    productCapacityPackage: "unknown",
    productPlan: {
      planKey: null,
      planDisplayName: null,
      capacityAuthority: PRODUCT_CAPACITY_AUTHORITY.coreTable,
      lifetimeDoesNotImplyUnlimited: true,
    },
    price: {
      amountMinor: null,
      amountMajor: null,
      currency: null,
      verified: false,
      interval: null,
    },
    period: {
      currentPeriodStartIso: null,
      currentPeriodEndIso: null,
      nextRenewalIso: null,
      isLifetimeDuration: false,
    },
    siblingAgreements: [],
    licenseEntitlements: {
      users: { used: null, max: null, verified: false, overCapacity: null },
      installations: { used: null, max: null, verified: false, overCapacity: null },
      domains: { used: null, max: null, verified: false, overCapacity: null },
      unknownIsNotZero: true,
      lockoutOnOverCapacity: false,
    },
    productSpecificEntitlements: [],
    invoices: [],
    portal: { ready: false, reason: "read_failed" },
    invoiceProfile: {
      quality: "unavailable",
      street: null,
      postalCode: null,
      city: null,
      country: null,
      source: "none",
      placeholderSuppressed: false,
      missingFields: ["street", "postalCode", "city", "country"],
      isCompleteLegalBillingProfile: false,
    },
    verification: {
      overall: verification,
      stripeSubscription: verification,
      invoiceProjection: verification,
      capacity: verification,
      invoiceAddress: verification,
    },
    merchantVerifiedPaymentContractId: AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
    fixedCosts: null,
    outstanding: null,
    upcomingPayment: null,
  };
}
