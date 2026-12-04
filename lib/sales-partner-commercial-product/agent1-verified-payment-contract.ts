/**
 * Exact contract Agent 1 must deliver for merchant verified payments.
 * Agent 4 owns conversion → commission → settlement Core.
 * Agent 1 stands still until separate YES — this documents the handoff only.
 * Never mix Aipify SaaS Stripe subscription charges into merchant ledger.
 */

import type { MerchantConversionProvider } from "./merchant-conversion";
import type { ConversionEventKindV27 } from "./conversion-contract-v27";

export const AGENT1_VERIFIED_PAYMENT_CONTRACT_ID =
  "merchant_verified_payment_handoff_v1" as const;

export type Agent1VerifiedPaymentEvent = {
  contractId: typeof AGENT1_VERIFIED_PAYMENT_CONTRACT_ID;
  /** Tenant organization id (merchant). */
  ownerTenantId: string;
  /** Must resolve to tenant_commercial program. */
  programId: string;
  provider: MerchantConversionProvider;
  /** Provider store / connection id from Commerce Integration Center. */
  providerStoreId: string;
  providerEventId: string;
  /** Stable economic order / payment identity across retries. */
  economicOrderId: string;
  billingPeriodId: string | null;
  eventKind: ConversionEventKindV27;
  /** True only after provider-verified capture (signed webhook / verified API). */
  paidCaptured: boolean;
  currency: string;
  /** Net eligible merchandise after discounts; excludes VAT/shipping; integer minor units. */
  netEligibleMinor: number;
  salesLinkToken: string | null;
  /** Seller membership when attribution known; null → exception queue, never invent. */
  sellerMembershipId: string | null;
  occurredAtIso: string;
  /** Idempotency: owner_tenant + program + this key unique in conversion_events. */
  idempotencyKey: string;
  signatureValid: boolean;
  /** Optional refund/chargeback pointer to original commission economic key. */
  originalEconomicCommissionKey: string | null;
};

export type Agent1RefundCorrection = {
  contractId: typeof AGENT1_VERIFIED_PAYMENT_CONTRACT_ID;
  ownerTenantId: string;
  programId: string;
  economicOrderId: string;
  eventKind: "order_refunded" | "order_partial_refund" | "chargeback";
  remainingEligibleNetMinor: number;
  currency: string;
  providerEventId: string;
  idempotencyKey: string;
  signatureValid: boolean;
  occurredAtIso: string;
};

export const AGENT1_PAYMENT_REQUIREMENTS = {
  signedWebhooks: true,
  replayProtection: true,
  idempotencyRequired: true,
  noCreditOnUnsigned: true,
  noCreditOnClickAlone: true,
  separateFromAipifySubscriptionStripe: true,
  localFixtureCreditInProduction: false,
  deliverIntoCoreTable: "sales_partner_merchant_conversion_events",
  consumeByAgent4Rpc: "list_sales_partner_merchant_conversion_events",
} as const;

export function assertAgent1PaymentReadyForLedger(
  event: Agent1VerifiedPaymentEvent,
): { ok: true } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];
  if (!event.signatureValid) reasons.push("signature_invalid");
  if (!event.paidCaptured && event.eventKind === "order_paid") {
    reasons.push("paid_not_captured");
  }
  if (!event.idempotencyKey.trim()) reasons.push("idempotency_missing");
  if (!/^[A-Z]{3}$/.test(event.currency)) reasons.push("currency_invalid");
  if (!Number.isInteger(event.netEligibleMinor) || event.netEligibleMinor < 0) {
    reasons.push("net_eligible_invalid");
  }
  if (reasons.length) return { ok: false, reasons };
  return { ok: true };
}
