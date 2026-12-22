/**
 * Merchant seller commission-row presentation.
 * Uses only fields stored on the conversion/settlement record.
 * Never invents a product, billing interval, or commission amount.
 */

export const MERCHANT_COMMISSION_STATUSES = [
  "registered",
  "pending_qualification",
  "awaiting_qualification",
  "earned",
  "approved_for_payout",
  "queued_for_payout",
  "paid",
  "reversed",
  "rejected",
] as const;

export const MERCHANT_SETTLEMENT_STATUSES = [
  "ready",
  "recorded",
  "in_progress",
  "approved_for_payout",
  "paid",
  "confirmed",
  "on_hold",
  "missing_payout_info",
  "void",
  "payout_exception",
] as const;

export const MERCHANT_EVENT_KINDS = [
  "order_paid",
  "order_refunded",
  "order_cancelled",
  "order_partial_refund",
  "subscription_invoice_paid",
  "chargeback",
] as const;

export type MerchantCommissionStatus = (typeof MERCHANT_COMMISSION_STATUSES)[number];
export type MerchantSettlementStatus = (typeof MERCHANT_SETTLEMENT_STATUSES)[number];
export type MerchantEventKind = (typeof MERCHANT_EVENT_KINDS)[number];

export function classifyMerchantCommissionStatus(
  value: string | null | undefined,
): MerchantCommissionStatus | "unknown" {
  const raw = (value ?? "").trim().toLowerCase();
  return (MERCHANT_COMMISSION_STATUSES as readonly string[]).includes(raw)
    ? (raw as MerchantCommissionStatus)
    : "unknown";
}

export function classifyMerchantSettlementStatus(
  value: string | null | undefined,
): MerchantSettlementStatus | "unknown" {
  const raw = (value ?? "").trim().toLowerCase();
  return (MERCHANT_SETTLEMENT_STATUSES as readonly string[]).includes(raw)
    ? (raw as MerchantSettlementStatus)
    : "unknown";
}

export function classifyMerchantEventKind(
  value: string | null | undefined,
): MerchantEventKind | "unknown" {
  const raw = (value ?? "").trim().toLowerCase();
  return (MERCHANT_EVENT_KINDS as readonly string[]).includes(raw)
    ? (raw as MerchantEventKind)
    : "unknown";
}

export function formatMerchantLedgerDate(
  value: string | null | undefined,
  locale: string,
  unavailable: string,
): string {
  if (!value) return unavailable;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return unavailable;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(parsed));
}
