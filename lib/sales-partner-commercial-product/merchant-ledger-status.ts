/**
 * Merchant sales/commission ledger presentation status.
 * Distinguishes Core-unavailable from verified empty (never invent rows).
 */

export type MerchantLedgerSurface = "sales" | "commissions" | "settlements";

export type MerchantLedgerStatusKind =
  | "core_writer_pending"
  | "empty"
  | "populated"
  | "error";

export type MerchantLedgerStatus = {
  surface: MerchantLedgerSurface;
  kind: MerchantLedgerStatusKind;
  notice: string;
  rowCount: number;
};

/** Core merchant conversion/ledger readers+writers are LIVE after Production YES + App activation. */
export const MERCHANT_LEDGER_CORE_READY = true;

export function resolveMerchantLedgerStatus(
  surface: MerchantLedgerSurface,
  opts?: { rowCount?: number; error?: boolean },
): MerchantLedgerStatus {
  if (opts?.error) {
    return {
      surface,
      kind: "error",
      notice: "ledger_query_failed",
      rowCount: 0,
    };
  }
  if (!MERCHANT_LEDGER_CORE_READY) {
    return {
      surface,
      kind: "core_writer_pending",
      notice: "merchant_ledger_core_pending",
      rowCount: 0,
    };
  }
  const rowCount = typeof opts?.rowCount === "number" ? Math.max(0, opts.rowCount) : 0;
  return {
    surface,
    kind: rowCount === 0 ? "empty" : "populated",
    notice: rowCount === 0 ? "ledger_empty_verified" : "ledger_populated",
    rowCount,
  };
}
