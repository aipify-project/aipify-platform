/**
 * Typed read-contract Agent 1 → Agent 2 for APP commercial presentation.
 * Agent 2 owns UI; Agent 1 owns Core/product truth projected through these fields.
 * Never invent money, capacity, renewal, or portal readiness.
 */

import { PRODUCT_PACKAGES, getPlanLimit } from "@/lib/core/plans";
import type { PlanType } from "@/lib/platform/types";
import { AGENT1_VERIFIED_PAYMENT_CONTRACT_ID } from "@/lib/sales-partner-commercial-product/agent1-verified-payment-contract";

export const AGENT2_COMMERCIAL_READ_CONTRACT_ID =
  "agent2_commercial_subscription_read_v1" as const;

export type CommercialAgreementType =
  | "lifetime"
  | "subscription_monthly"
  | "subscription_yearly"
  | "one_time"
  | "trial"
  | "unknown";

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
  /** false when amount/currency are not verified from Stripe/Core. */
  verified: boolean;
};

export type CommercialPeriod = {
  currentPeriodStartIso: string | null;
  currentPeriodEndIso: string | null;
  nextRenewalIso: string | null;
  /** Lifetime must keep nextRenewalIso null and never hide a separate monthly agreement. */
  isLifetime: boolean;
};

export type CommercialEntitlementCapacity = {
  users: { used: number | null; max: number | null; verified: boolean };
  installations: { used: number | null; max: number | null; verified: boolean };
  domains: { used: number | null; max: number | null; verified: boolean };
  /** Unknown must not render as 0. */
  unknownIsNotZero: true;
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
  quality: "registered" | "needs_verification" | "not_registered" | "unavailable";
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  /** Placeholders like "Billing address pending, 0000 Oslo" must not appear as real address. */
  placeholderSuppressed: boolean;
};

export type Agent2CommercialReadModel = {
  contractId: typeof AGENT2_COMMERCIAL_READ_CONTRACT_ID;
  productPlan: {
    planKey: string | null;
    planDisplayName: string | null;
    packageKey: PlanType | null;
    /** Product register / Core is authoritative — never APP-hardcoded for display truth. */
    capacityAuthority: "core_plans" | "subscription_row" | "product_register" | "unknown";
  };
  agreementType: CommercialAgreementType;
  price: CommercialMoneyAmount & { interval: "month" | "year" | "lifetime" | "one_time" | null };
  period: CommercialPeriod;
  /** Separate agreements must remain separate rows (e.g. Lifetime + Sales Partner 499). */
  siblingAgreements: Array<{
    agreementType: CommercialAgreementType;
    productName: string | null;
    price: CommercialMoneyAmount;
    period: CommercialPeriod;
  }>;
  licenseEntitlements: CommercialEntitlementCapacity;
  invoices: CommercialInvoiceReceiptRef[];
  portal: CommercialPortalReadiness;
  invoiceProfile: CommercialInvoiceProfileRead;
  verification: {
    overall: CommercialVerificationStatus;
    stripeSubscription: CommercialVerificationStatus;
    invoiceProjection: CommercialVerificationStatus;
    capacity: CommercialVerificationStatus;
  };
  /** Merchant verified-payment stream is separate from Aipify SaaS. */
  merchantVerifiedPaymentContractId: typeof AGENT1_VERIFIED_PAYMENT_CONTRACT_ID;
  fixedCosts: CommercialMoneyAmount | null;
  outstanding: CommercialMoneyAmount | null;
  upcomingPayment: CommercialMoneyAmount | null;
};

/** Starter / Kompis base package capacity from Core product packages (not APP hardcode for a tenant). */
export const KOMPIS_BASE_PACKAGE_CAPACITY = {
  planKey: "starter" as const,
  users: getPlanLimit("starter", "users"),
  installations: getPlanLimit("starter", "installations"),
  domains: getPlanLimit("starter", "domains"),
  source: "lib/core/plans.ts:PRODUCT_PACKAGES.starter",
} as const;

/** Exact source of historical 25 / 10 / 10 ceilings (Business plan seed + PRODUCT_PACKAGES). */
export const BUSINESS_PACKAGE_CAPACITY_SOURCE = {
  planKey: "business" as const,
  users: PRODUCT_PACKAGES.business.users,
  installations: PRODUCT_PACKAGES.business.installations,
  domains: PRODUCT_PACKAGES.business.domains,
  coreSeedMigration: "supabase/migrations/20260610290000_license_domain_foundation.sql",
  tsPackage: "lib/core/plans.ts:PRODUCT_PACKAGES.business",
} as const;

export const AGENT2_COMMERCIAL_READ_RULES = {
  separateLifetimeFromMonthlyRenewal: true,
  currencyPerAgreement: true,
  fixedOutstandingUpcomingAreSeparateFields: true,
  countsShowZeroNotDash: true,
  moneyZerosShowLocaleWithCurrency: true,
  percentsTwoDecimals: true,
  unverifiedMarkedClearly: true,
  noParallelMerchantLedger: true,
  keepBothStripeDestinations: true,
  productRegisterAuthoritativeForNewPurchases: true,
} as const;

export function emptyAgent2CommercialReadModel(
  verification: CommercialVerificationStatus = "unavailable",
): Agent2CommercialReadModel {
  return {
    contractId: AGENT2_COMMERCIAL_READ_CONTRACT_ID,
    productPlan: {
      planKey: null,
      planDisplayName: null,
      packageKey: null,
      capacityAuthority: "unknown",
    },
    agreementType: "unknown",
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
      isLifetime: false,
    },
    siblingAgreements: [],
    licenseEntitlements: {
      users: { used: null, max: null, verified: false },
      installations: { used: null, max: null, verified: false },
      domains: { used: null, max: null, verified: false },
      unknownIsNotZero: true,
    },
    invoices: [],
    portal: { ready: false, reason: "read_failed" },
    invoiceProfile: {
      quality: "unavailable",
      street: null,
      postalCode: null,
      city: null,
      country: null,
      placeholderSuppressed: false,
    },
    verification: {
      overall: verification,
      stripeSubscription: verification,
      invoiceProjection: verification,
      capacity: verification,
    },
    merchantVerifiedPaymentContractId: AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
    fixedCosts: null,
    outstanding: null,
    upcomingPayment: null,
  };
}
