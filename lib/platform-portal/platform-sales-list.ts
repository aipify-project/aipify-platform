/**
 * Platform sales list — confirmed Stripe evt_* payments only.
 * Escapes CSV formula injection. Never includes synthetic UUID rows or admin grants.
 */

import {
  extractCheckoutAmountMajor,
  extractCommerceIdentityFromPayload,
  isExcludedCommerceSale,
  type RecentCommerceSale,
} from "./daily-commerce-metrics";
import {
  bindCommerceSaleAliases,
  commerceSaleEconomicKey,
  commerceSaleEconomicRank,
  findCommerceSaleClusterId,
} from "./commerce-sale-economic-key";

export type PlatformSalesListFilters = {
  q?: string;
  provider?: string;
  currency?: string;
  status?: string;
  productKey?: string;
  fromIso?: string;
  toIso?: string;
  limit?: number;
  offset?: number;
};

export type PlatformSalesListRow = RecentCommerceSale & {
  invoiceRef: string | null;
};

export type PlatformSalesListResult = {
  rows: PlatformSalesListRow[];
  total: number;
  grossByCurrency: Record<string, number>;
};

export function normalizeSalesListFilters(
  input: PlatformSalesListFilters
): Required<
  Pick<PlatformSalesListFilters, "limit" | "offset">
> &
  PlatformSalesListFilters {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const offset = Math.max(input.offset ?? 0, 0);
  return { ...input, limit, offset };
}

function matchesQuery(row: PlatformSalesListRow, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay = [
    row.organizationId,
    row.productKey,
    row.providerEventId,
    row.invoiceRef,
    row.currency,
    row.paymentStatus,
    row.provider,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

export function buildPlatformSalesList(input: {
  sales: Array<{
    organizationId: string | null;
    amountMajor: number | null;
    currency: string | null;
    createdAtIso: string;
    providerEventId: string | null;
    productKey?: string | null;
    paymentStatus?: string | null;
    provider?: string | null;
    invoiceRef?: string | null;
    checkoutSessionId?: string | null;
    paymentIntentId?: string | null;
    subscriptionId?: string | null;
  }>;
  filters?: PlatformSalesListFilters;
}): PlatformSalesListResult {
  const filters = normalizeSalesListFilters(input.filters ?? {});
  const fromMs = filters.fromIso ? Date.parse(filters.fromIso) : Number.NaN;
  const toMs = filters.toIso ? Date.parse(filters.toIso) : Number.NaN;

  const aliasToCluster = new Map<string, string>();
  const deduped = new Map<string, PlatformSalesListRow & { rank: number }>();
  for (const row of input.sales) {
    if (isExcludedCommerceSale(row)) continue;
    const providerEventId = row.providerEventId?.trim() ?? "";
    if (!providerEventId.startsWith("evt_")) continue;
    const paidAt = Date.parse(row.createdAtIso);
    if (Number.isNaN(paidAt)) continue;
    if (!Number.isNaN(fromMs) && paidAt < fromMs) continue;
    if (!Number.isNaN(toMs) && paidAt >= toMs) continue;

    const mapped: PlatformSalesListRow & { rank: number } = {
      providerEventId,
      organizationId: row.organizationId,
      amountMajor: row.amountMajor,
      currency: row.currency ? row.currency.toUpperCase() : null,
      paidAtIso: new Date(paidAt).toISOString(),
      productKey: row.productKey?.trim() || null,
      paymentStatus: row.paymentStatus?.trim() || "paid",
      provider: row.provider?.trim() || "stripe",
      invoiceRef: row.invoiceRef?.trim() || null,
      rank: 0,
    };

    if (filters.provider && mapped.provider !== filters.provider.trim().toLowerCase()) continue;
    if (filters.currency && mapped.currency !== filters.currency.trim().toUpperCase()) continue;
    if (filters.status && mapped.paymentStatus !== filters.status.trim().toLowerCase()) continue;
    if (
      filters.productKey &&
      (mapped.productKey ?? "").toLowerCase() !== filters.productKey.trim().toLowerCase()
    ) {
      continue;
    }
    if (filters.q && !matchesQuery(mapped, filters.q)) continue;

    const refs = {
      providerEventId,
      invoiceRef: row.invoiceRef,
      checkoutSessionId: row.checkoutSessionId,
      paymentIntentId: row.paymentIntentId,
      subscriptionId: row.subscriptionId,
      organizationId: row.organizationId,
      amountMajor: row.amountMajor,
      currency: row.currency,
    };
    const rank = commerceSaleEconomicRank(refs);
    mapped.rank = rank;
    const existingId = findCommerceSaleClusterId(aliasToCluster, refs);
    const clusterId = existingId ?? commerceSaleEconomicKey(refs);
    const existing = deduped.get(clusterId);
    if (existing) {
      if (existing.rank < rank) {
        bindCommerceSaleAliases(aliasToCluster, clusterId, refs);
        continue;
      }
      if (existing.rank === rank && Date.parse(existing.paidAtIso) >= paidAt) {
        bindCommerceSaleAliases(aliasToCluster, clusterId, refs);
        continue;
      }
    }
    deduped.set(clusterId, mapped);
    bindCommerceSaleAliases(aliasToCluster, clusterId, refs);
  }

  const sorted = Array.from(deduped.values())
    .map(({ rank: _rank, ...row }) => row)
    .sort((a, b) => Date.parse(b.paidAtIso) - Date.parse(a.paidAtIso));
  const grossByCurrency: Record<string, number> = {};
  for (const row of sorted) {
    if (!row.currency || row.amountMajor == null || !Number.isFinite(row.amountMajor)) continue;
    grossByCurrency[row.currency] = (grossByCurrency[row.currency] ?? 0) + row.amountMajor;
  }

  return {
    rows: sorted.slice(filters.offset, filters.offset + filters.limit),
    total: sorted.length,
    grossByCurrency,
  };
}

/** Escape CSV cells so spreadsheet formula injection cannot run on open. */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  let text = String(value);
  if (/^[=+\-@]/.test(text) || text.startsWith("\t")) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function salesListToCsv(rows: PlatformSalesListRow[]): string {
  const header = [
    "paid_at",
    "organization_id",
    "product",
    "provider_event_id",
    "invoice_ref",
    "amount",
    "currency",
    "status",
    "provider",
  ];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        escapeCsvCell(row.paidAtIso),
        escapeCsvCell(row.organizationId),
        escapeCsvCell(row.productKey),
        escapeCsvCell(row.providerEventId),
        escapeCsvCell(row.invoiceRef),
        escapeCsvCell(row.amountMajor),
        escapeCsvCell(row.currency),
        escapeCsvCell(row.paymentStatus),
        escapeCsvCell(row.provider),
      ].join(",")
    );
  }
  return lines.join("\n") + "\n";
}

export function mapPaymentEventToSaleRow(row: {
  provider?: unknown;
  provider_event_id?: unknown;
  created_at?: unknown;
  customer_id?: unknown;
  raw_payload?: unknown;
  status?: unknown;
}): {
  organizationId: string | null;
  amountMajor: number | null;
  currency: string | null;
  createdAtIso: string;
  providerEventId: string | null;
  productKey: string | null;
  paymentStatus: string;
  provider: string;
  invoiceRef: string | null;
  checkoutSessionId: string | null;
  paymentIntentId: string | null;
  subscriptionId: string | null;
} | null {
  const status = typeof row.status === "string" ? row.status.trim() : "";
  if (status === "superseded_by_canonical_evt") return null;
  const providerEventId =
    typeof row.provider_event_id === "string" ? row.provider_event_id.trim() : "";
  if (!providerEventId.startsWith("evt_")) return null;
  const ingestedAtIso = typeof row.created_at === "string" ? row.created_at : "";
  if (!ingestedAtIso) return null;
  const extracted = extractCheckoutAmountMajor(row.raw_payload);
  const identity = extractCommerceIdentityFromPayload(row.raw_payload);
  const organizationId =
    extracted.organizationId ||
    (typeof row.customer_id === "string" ? row.customer_id : null);

  return {
    organizationId,
    amountMajor: extracted.amountMajor,
    currency: extracted.currency,
    createdAtIso: extracted.paidAtIso || ingestedAtIso,
    providerEventId,
    productKey: extracted.productKey,
    paymentStatus: "paid",
    provider: typeof row.provider === "string" ? row.provider : "stripe",
    invoiceRef: identity.invoiceRef,
    checkoutSessionId: identity.checkoutSessionId,
    paymentIntentId: identity.paymentIntentId,
    subscriptionId: identity.subscriptionId,
  };
}
