/**
 * Bridge CIC verified sale → Agent 1 merchant_verified_payment_handoff_v1.
 * Never invent a parallel commission ledger.
 */

import {
  AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
  assertAgent1PaymentReadyForLedger,
  type Agent1RefundCorrection,
  type Agent1VerifiedPaymentEvent,
} from "@/lib/sales-partner-commercial-product/agent1-verified-payment-contract";
import type { MerchantConversionProvider } from "@/lib/sales-partner-commercial-product/merchant-conversion";
import type { CicProviderId } from "./types";

export function cicProviderToMerchantConversionProvider(
  providerId: CicProviderId,
): MerchantConversionProvider | null {
  if (providerId === "shopify") return "shopify";
  if (providerId === "woocommerce") return "woocommerce";
  if (providerId === "api_webhooks") return "generic_webhook";
  return null;
}

export type CicPaymentHandoffInput = {
  ownerTenantId: string;
  programId: string;
  providerId: CicProviderId;
  providerStoreId: string;
  providerEventId: string;
  economicOrderId: string;
  billingPeriodId: string | null;
  paidCaptured: boolean;
  currency: string;
  netEligibleMinor: number;
  salesLinkToken: string | null;
  sellerMembershipId: string | null;
  occurredAtIso: string;
  signatureValid: boolean;
  /** WordPress / universal tracking alone must never set paidCaptured. */
  sourceIsPaymentAuthoritative: boolean;
};

export function buildAgent1VerifiedPaymentHandoff(
  input: CicPaymentHandoffInput,
):
  | { ok: true; event: Agent1VerifiedPaymentEvent }
  | { ok: false; reasons: string[] } {
  const reasons: string[] = [];
  if (!input.sourceIsPaymentAuthoritative) {
    reasons.push("source_not_payment_authoritative");
  }
  if (
    input.providerId === "wordpress" ||
    input.providerId === "universal_tracking"
  ) {
    reasons.push("tracking_alone_not_payment_proof");
  }
  const provider = cicProviderToMerchantConversionProvider(input.providerId);
  if (!provider) {
    reasons.push("provider_not_mapped_to_merchant_conversion");
  }
  if (reasons.length) return { ok: false, reasons };

  const event: Agent1VerifiedPaymentEvent = {
    contractId: AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
    ownerTenantId: input.ownerTenantId,
    programId: input.programId,
    provider: provider!,
    providerStoreId: input.providerStoreId,
    providerEventId: input.providerEventId,
    economicOrderId: input.economicOrderId,
    billingPeriodId: input.billingPeriodId,
    eventKind: "order_paid",
    paidCaptured: input.paidCaptured,
    currency: input.currency,
    netEligibleMinor: input.netEligibleMinor,
    salesLinkToken: input.salesLinkToken,
    sellerMembershipId: input.sellerMembershipId,
    occurredAtIso: input.occurredAtIso,
    idempotencyKey: `${input.ownerTenantId}:${input.programId}:${input.economicOrderId}:${input.providerEventId}`,
    signatureValid: input.signatureValid,
    originalEconomicCommissionKey: null,
  };

  const gate = assertAgent1PaymentReadyForLedger(event);
  if (!gate.ok) return gate;
  return { ok: true, event };
}

export function buildAgent1RefundHandoff(input: {
  ownerTenantId: string;
  programId: string;
  economicOrderId: string;
  eventKind: Agent1RefundCorrection["eventKind"];
  remainingEligibleNetMinor: number;
  currency: string;
  providerEventId: string;
  signatureValid: boolean;
  occurredAtIso: string;
}):
  | { ok: true; event: Agent1RefundCorrection }
  | { ok: false; reasons: string[] } {
  if (!input.signatureValid) {
    return { ok: false, reasons: ["signature_invalid"] };
  }
  return {
    ok: true,
    event: {
      contractId: AGENT1_VERIFIED_PAYMENT_CONTRACT_ID,
      ownerTenantId: input.ownerTenantId,
      programId: input.programId,
      economicOrderId: input.economicOrderId,
      eventKind: input.eventKind,
      remainingEligibleNetMinor: input.remainingEligibleNetMinor,
      currency: input.currency,
      providerEventId: input.providerEventId,
      idempotencyKey: `${input.ownerTenantId}:${input.programId}:refund:${input.providerEventId}`,
      signatureValid: input.signatureValid,
      occurredAtIso: input.occurredAtIso,
    },
  };
}
