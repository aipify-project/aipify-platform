/**
 * Complete Core contracts for merchant commission + settlement (no money movement).
 * Agent 4 owns these surfaces; Agent 1 delivers verified payments into conversion_events.
 */

import type { MerchantCommissionSnapshot } from "./merchant-commission-math";
import {
  adjustCommissionOnRefund,
  computeCommissionMinor,
} from "./merchant-commission-math";

export const COMMISSION_SETTLEMENT_CONTRACT_ID =
  "merchant_commission_settlement_core_v1" as const;

/** Registered vs earned — payment confirmed ≠ immediately earnable. */
export type CommissionEarningPhase =
  | "registered"
  | "pending_qualification"
  | "earned"
  | "adjusted"
  | "reversed"
  | "void";

export type CommissionPaymentPhase =
  | "registered"
  | "payment_confirmed"
  | "partially_refunded"
  | "refunded"
  | "chargeback";

export type SettlementPeriodDraft = {
  ownerTenantId: string;
  programId: string;
  sellerMembershipId: string;
  currency: string;
  /** Conversion event ids reserved into this period (atomic). */
  conversionEventIds: string[];
  idempotencyKey: string;
};

export type ManualDocumentedPayout = {
  settlementId: string;
  /** Bank/reference the company already paid outside Aipify. */
  externalReference: string;
  notes: string | null;
  confirmation: true;
  idempotencyKey: string;
  /** Always false — Aipify never transfers funds. */
  moneyTransfer: false;
};

export type SellerPersonalOverviewContract = {
  definition: "merchant_seller_overview_v1";
  membershipId: string;
  events: Array<{
    id: string;
    providerOrderId: string;
    currency: string;
    netEligibleMinor: number;
    commissionMinor: number | null;
    status: string;
    occurredAt: string;
  }>;
  settlements: Array<{
    id: string;
    currency: string;
    amountMinor: number;
    status: string;
    createdAt: string;
    confirmedAt: string | null;
  }>;
};

export type ReportExportContract = {
  definition: "merchant_commission_report_export_v1";
  /** CSV/JSON of ledger rows — metadata only; no bank credentials. */
  formats: ("csv" | "json")[];
  surfaces: ("conversions" | "commission_ledger" | "settlements" | "seller_overview")[];
  moneyTransfer: false;
};

export function prepareCommissionOnPaid(input: {
  snapshot: MerchantCommissionSnapshot;
  eligibleNetMinor: number;
}): {
  commissionMinor: number;
  paymentPhase: CommissionPaymentPhase;
  earningPhase: CommissionEarningPhase;
} {
  return {
    commissionMinor: computeCommissionMinor(input.snapshot, input.eligibleNetMinor),
    paymentPhase: "payment_confirmed",
    earningPhase: "registered",
  };
}

export function prepareCommissionRefundCorrection(input: {
  snapshot: MerchantCommissionSnapshot;
  originalEligibleNetMinor: number;
  remainingEligibleNetMinor: number;
  originalCommissionMinor: number;
}): {
  commissionMinor: number;
  adjustmentMinor: number;
  paymentPhase: CommissionPaymentPhase;
  earningPhase: CommissionEarningPhase;
  policy: string;
} {
  const adj = adjustCommissionOnRefund({
    ...input,
    fixedPartialPolicy: "keep_until_full_cancel",
  });
  const paymentPhase: CommissionPaymentPhase =
    input.remainingEligibleNetMinor <= 0
      ? "refunded"
      : input.remainingEligibleNetMinor < input.originalEligibleNetMinor
        ? "partially_refunded"
        : "payment_confirmed";
  return {
    commissionMinor: adj.commissionMinor,
    adjustmentMinor: adj.adjustmentMinor,
    paymentPhase,
    earningPhase: adj.commissionMinor === 0 ? "reversed" : "adjusted",
    policy: adj.policy,
  };
}

export const SETTLEMENT_REPORT_EXPORT: ReportExportContract = {
  definition: "merchant_commission_report_export_v1",
  formats: ["csv", "json"],
  surfaces: ["conversions", "commission_ledger", "settlements", "seller_overview"],
  moneyTransfer: false,
};
