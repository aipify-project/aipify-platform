/**
 * Paid commission is Core status `paid` only.
 * Payable (`approved_for_payout` / `queued_for_payout`) is a different KPI.
 */

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function saleCurrency(row: Record<string, unknown>): string | null {
  const raw = row.snapshot_currency ?? row.snapshotCurrency;
  return typeof raw === "string" && /^[A-Z]{3}$/.test(raw.trim()) ? raw.trim() : null;
}

function salesRowsFromPayload(payload: unknown): unknown[] | null {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  if (!root) return null;
  return Array.isArray(root.sales) ? root.sales : null;
}

export function paidCommissionFromEconomyPayload(payload: unknown): number | null {
  const root = asRecord(payload);
  const stats = root ? asRecord(root.stats) ?? asRecord(root.summary) : null;
  const statsPaid = stats ? finiteNumber(stats.paid_commissions) : null;
  if (statsPaid != null) return statsPaid;

  const salesRows = salesRowsFromPayload(payload);
  if (!salesRows) return null;
  if (salesRows.length === 0) return 0;

  let paid = 0;
  let currency: string | null = null;
  for (const item of salesRows) {
    const row = asRecord(item);
    if (!row) return null;
    const status = typeof row.status === "string" ? row.status.trim() : "";
    const amount = finiteNumber(row.snapshot_amount ?? row.snapshotAmount);
    const rowCurrency = saleCurrency(row);
    if (!status || amount == null || rowCurrency == null) return null;
    if (currency && currency !== rowCurrency) return null;
    currency = rowCurrency;
    if (status === "paid") paid += amount;
  }
  return paid;
}
