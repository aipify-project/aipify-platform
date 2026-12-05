/**
 * Platform finance read honesty — never invent Stripe fees, VAT, FX, or MRR.
 * Gross collected from confirmed evt_ sales may be available; net / fee / VAT / MRR
 * stay unavailable until an authoritative sourced feed exists.
 *
 * Shared MRR/ARR/series contract for Finance Center + Platform Dashboard:
 * `lib/platform-portal/finance-metrics-contract.ts` (definition finance_metrics_v1_20261205).
 */

import {
  PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
  PLATFORM_FINANCE_MRR_DEFINITION,
} from "./finance-metrics-contract";

export {
  PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
  PLATFORM_FINANCE_FX_NOTE,
  PLATFORM_FINANCE_METRICS_DEFINITION_VERSION,
  PLATFORM_FINANCE_MRR_DEFINITION,
} from "./finance-metrics-contract";

export type FinanceMetric<T> =
  | { state: "value"; value: T }
  | { state: "unavailable"; reason: string };

export type CommerceFinanceReadModel = {
  /** Confirmed collected gross by currency from economic-deduped Stripe evt_ sales. */
  grossCollectedByCurrency: FinanceMetric<Record<string, number>>;
  vatByCurrency: FinanceMetric<Record<string, number>>;
  refundsByCurrency: FinanceMetric<Record<string, number>>;
  stripeFeesByCurrency: FinanceMetric<Record<string, number>>;
  netProceedsByCurrency: FinanceMetric<Record<string, number>>;
  /**
   * MRR = normalized recurring subscription value (annual / 12).
   * Excludes one-time, manual free grants, and external merchant turnover.
   */
  mrrByCurrency: FinanceMetric<Record<string, number>>;
  mrrDefinition: string;
  cashVsAccountingNote: string;
};

/** Prefer PLATFORM_FINANCE_MRR_DEFINITION — alias for existing call sites. */
export const COMMERCE_MRR_DEFINITION = PLATFORM_FINANCE_MRR_DEFINITION;

/** Prefer PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE — alias for existing call sites. */
export const COMMERCE_CASH_VS_ACCOUNTING_NOTE = PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE;

export function buildCommerceFinanceReadModel(input?: {
  grossCollectedByCurrency?: Record<string, number> | null;
  vatByCurrency?: Record<string, number> | null;
  refundsByCurrency?: Record<string, number> | null;
  stripeFeesByCurrency?: Record<string, number> | null;
  netProceedsByCurrency?: Record<string, number> | null;
  mrrByCurrency?: Record<string, number> | null;
}): CommerceFinanceReadModel {
  const asMetric = (
    value: Record<string, number> | null | undefined,
    missingReason: string,
  ): FinanceMetric<Record<string, number>> => {
    if (!value || Object.keys(value).length === 0) {
      return { state: "unavailable", reason: missingReason };
    }
    return { state: "value", value };
  };

  return {
    grossCollectedByCurrency: asMetric(
      input?.grossCollectedByCurrency,
      "no_confirmed_gross_rows",
    ),
    vatByCurrency: asMetric(input?.vatByCurrency, "vat_source_not_wired"),
    refundsByCurrency: asMetric(input?.refundsByCurrency, "refund_ledger_not_wired"),
    stripeFeesByCurrency: asMetric(
      input?.stripeFeesByCurrency,
      "stripe_fee_balance_transactions_not_wired",
    ),
    netProceedsByCurrency: asMetric(
      input?.netProceedsByCurrency,
      "net_requires_fee_and_refund_sources",
    ),
    mrrByCurrency: asMetric(input?.mrrByCurrency, "recurring_subscription_mrr_feed_not_wired"),
    mrrDefinition: COMMERCE_MRR_DEFINITION,
    cashVsAccountingNote: COMMERCE_CASH_VS_ACCOUNTING_NOTE,
  };
}
