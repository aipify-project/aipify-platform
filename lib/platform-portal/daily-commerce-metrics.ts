/**
 * Platform dashboard — today's sales / new customers (Europe/Oslo day boundary)
 * plus rolling elapsed windows (e.g. last 24 hours).
 * Zero only when a real aggregate is computed. Missing inputs → unavailable.
 * Platform-own and known internal orgs are excluded from both metrics.
 * Paid time prefers provider paid timestamp over ingestion `created_at`.
 */

import type { LiveCount } from "./dashboard-live-view";
import { readNonNegativeCount } from "./dashboard-live-view";

export const PLATFORM_DAILY_METRICS_TIMEZONE = "Europe/Oslo" as const;

/** Known platform-own / internal orgs — never counted as SaaS customers or sales. */
export const PLATFORM_EXCLUDED_COMMERCE_ORG_IDS = new Set<string>([
  "32d748eb-9a66-4174-a416-18a813610d3e", // Unonight platform-own
]);

export type DailyCommerceSaleRow = {
  organizationId: string | null;
  amountMajor: number | null;
  currency: string | null;
  /** Prefer provider paid timestamp; fall back to ingestion time only when paid time unknown. */
  createdAtIso: string;
  providerEventId: string | null;
  productKey?: string | null;
  paymentStatus?: string | null;
  provider?: string | null;
};

export type DailyCommerceOrgRow = {
  organizationId: string;
  createdAtIso: string;
};

export type CommerceWindowMetrics = {
  windowStartIso: string;
  windowEndIso: string;
  salesCount: LiveCount;
  salesGrossByCurrency: Record<string, number>;
  salesGrossDisplay: LiveCount;
  salesCurrency: string | null;
  newCustomers: LiveCount;
};

export type RecentCommerceSale = {
  providerEventId: string;
  organizationId: string | null;
  amountMajor: number | null;
  currency: string | null;
  paidAtIso: string;
  productKey: string | null;
  paymentStatus: string;
  provider: string;
};

export type DailyCommerceMetrics = {
  dayStartIso: string;
  dayEndIso: string;
  timezone: typeof PLATFORM_DAILY_METRICS_TIMEZONE;
  todaysSalesCount: LiveCount;
  /** Per-currency gross majors — unavailable when no rows or mixed without conversion. */
  todaysSalesGrossByCurrency: Record<string, number>;
  todaysSalesGrossDisplay: LiveCount;
  todaysSalesCurrency: string | null;
  todaysNewCustomers: LiveCount;
  rolling24h: CommerceWindowMetrics;
  recentSales: RecentCommerceSale[];
  refreshedAtIso: string;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Inclusive start / exclusive end for Europe/Oslo calendar day containing `now`. */
export function europeOsloDayBounds(now: Date = new Date()): { start: Date; end: Date; startIso: string; endIso: string } {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: PLATFORM_DAILY_METRICS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  // Construct Oslo midnight via temporal offset probe
  const probe = new Date(`${y}-${m}-${d}T12:00:00Z`);
  const OsloOffsetFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: PLATFORM_DAILY_METRICS_TIMEZONE,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const tzName =
    OsloOffsetFmt.formatToParts(probe).find((p) => p.type === "timeZoneName")?.value ?? "GMT+0";
  const match = tzName.match(/GMT([+-]\d{1,2})(?::?(\d{2}))?/);
  const hourOff = match ? Number(match[1]) : 0;
  const minOff = match && match[2] ? Number(match[2]) : 0;
  const offsetMinutes = hourOff * 60 + Math.sign(hourOff || 1) * minOff;
  // Local midnight Oslo as UTC = calendar date at 00:00 minus offset
  const startUtcMs =
    Date.UTC(Number(y), Number(m) - 1, Number(d), 0, 0, 0) - offsetMinutes * 60_000;
  const start = new Date(startUtcMs);
  const end = new Date(startUtcMs + 24 * 60 * 60 * 1000);
  return {
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function isExcludedCommerceOrg(organizationId: string | null | undefined): boolean {
  if (!organizationId) return true;
  return PLATFORM_EXCLUDED_COMMERCE_ORG_IDS.has(organizationId);
}

/** Rolling elapsed window ending at `now` (not calendar-day aligned). */
export function rollingElapsedWindowBounds(
  now: Date = new Date(),
  hours = 24,
): { start: Date; end: Date; startIso: string; endIso: string } {
  const end = now;
  const start = new Date(end.getTime() - Math.max(1, hours) * 60 * 60 * 1000);
  return {
    start,
    end,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function aggregateSalesWindow(input: {
  sales: DailyCommerceSaleRow[];
  newOrgs: DailyCommerceOrgRow[];
  startMs: number;
  endMs: number;
}): CommerceWindowMetrics {
  const salesInWindow = input.sales.filter((row) => {
    const t = Date.parse(row.createdAtIso);
    if (Number.isNaN(t)) return false;
    if (t < input.startMs || t >= input.endMs) return false;
    if (isExcludedCommerceOrg(row.organizationId)) return false;
    return true;
  });

  const byCurrency: Record<string, number> = {};
  const seenEvents = new Set<string>();
  for (const row of salesInWindow) {
    const key =
      row.providerEventId?.trim() || `${row.organizationId}:${row.createdAtIso}:${row.amountMajor}`;
    if (seenEvents.has(key)) continue;
    seenEvents.add(key);
    const currency = (row.currency ?? "").trim().toUpperCase();
    if (!currency || row.amountMajor == null || !Number.isFinite(row.amountMajor)) continue;
    byCurrency[currency] = (byCurrency[currency] ?? 0) + row.amountMajor;
  }

  const currencies = Object.keys(byCurrency);
  const salesCount = readNonNegativeCount(seenEvents.size);
  let salesGrossDisplay: LiveCount = { state: "unavailable" };
  let salesCurrency: string | null = null;
  if (currencies.length === 1) {
    salesCurrency = currencies[0]!;
    salesGrossDisplay = readNonNegativeCount(byCurrency[salesCurrency]);
  } else if (currencies.length === 0 && salesInWindow.length === 0) {
    salesGrossDisplay = { state: "value", value: 0 };
  }

  const newOrgs = input.newOrgs.filter((row) => {
    if (isExcludedCommerceOrg(row.organizationId)) return false;
    const t = Date.parse(row.createdAtIso);
    if (Number.isNaN(t)) return false;
    return t >= input.startMs && t < input.endMs;
  });
  const uniqueOrgs = new Set(newOrgs.map((o) => o.organizationId));

  return {
    windowStartIso: new Date(input.startMs).toISOString(),
    windowEndIso: new Date(input.endMs).toISOString(),
    salesCount,
    salesGrossByCurrency: byCurrency,
    salesGrossDisplay,
    salesCurrency,
    newCustomers: readNonNegativeCount(uniqueOrgs.size),
  };
}

export function buildRecentCommerceSales(
  sales: DailyCommerceSaleRow[],
  limit = 8,
): RecentCommerceSale[] {
  const deduped = new Map<string, RecentCommerceSale>();
  for (const row of sales) {
    if (isExcludedCommerceOrg(row.organizationId)) continue;
    const providerEventId = row.providerEventId?.trim() ?? "";
    if (!providerEventId.startsWith("evt_")) continue;
    const paidAt = Date.parse(row.createdAtIso);
    if (Number.isNaN(paidAt)) continue;
    const existing = deduped.get(providerEventId);
    if (existing && Date.parse(existing.paidAtIso) >= paidAt) continue;
    deduped.set(providerEventId, {
      providerEventId,
      organizationId: row.organizationId,
      amountMajor: row.amountMajor,
      currency: row.currency ? row.currency.toUpperCase() : null,
      paidAtIso: new Date(paidAt).toISOString(),
      productKey: row.productKey?.trim() || null,
      paymentStatus: row.paymentStatus?.trim() || "paid",
      provider: row.provider?.trim() || "stripe",
    });
  }
  return Array.from(deduped.values())
    .sort((a, b) => Date.parse(b.paidAtIso) - Date.parse(a.paidAtIso))
    .slice(0, Math.max(1, Math.min(limit, 25)));
}

export function buildDailyCommerceMetrics(input: {
  now?: Date;
  sales: DailyCommerceSaleRow[];
  newOrgs: DailyCommerceOrgRow[];
  recentLimit?: number;
}): DailyCommerceMetrics {
  const now = input.now ?? new Date();
  const bounds = europeOsloDayBounds(now);
  const rolling = rollingElapsedWindowBounds(now, 24);
  const today = aggregateSalesWindow({
    sales: input.sales,
    newOrgs: input.newOrgs,
    startMs: bounds.start.getTime(),
    endMs: bounds.end.getTime(),
  });
  const rolling24h = aggregateSalesWindow({
    sales: input.sales,
    newOrgs: input.newOrgs,
    startMs: rolling.start.getTime(),
    endMs: rolling.end.getTime(),
  });

  return {
    dayStartIso: bounds.startIso,
    dayEndIso: bounds.endIso,
    timezone: PLATFORM_DAILY_METRICS_TIMEZONE,
    todaysSalesCount: today.salesCount,
    todaysSalesGrossByCurrency: today.salesGrossByCurrency,
    todaysSalesGrossDisplay: today.salesGrossDisplay,
    todaysSalesCurrency: today.salesCurrency,
    todaysNewCustomers: today.newCustomers,
    rolling24h,
    recentSales: buildRecentCommerceSales(input.sales, input.recentLimit ?? 8),
    refreshedAtIso: now.toISOString(),
  };
}

export function extractCheckoutAmountMajor(rawPayload: unknown): {
  amountMajor: number | null;
  currency: string | null;
  organizationId: string | null;
  productKey: string | null;
  paidAtIso: string | null;
} {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return {
      amountMajor: null,
      currency: null,
      organizationId: null,
      productKey: null,
      paidAtIso: null,
    };
  }
  const row = rawPayload as Record<string, unknown>;
  const amountTotal = row.amount_total;
  const currency = typeof row.currency === "string" ? row.currency.toUpperCase() : null;
  const meta =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};
  const organizationId =
    (typeof meta.aipify_org_id === "string" && meta.aipify_org_id) ||
    (typeof meta.csp_customer_org_id === "string" && meta.csp_customer_org_id) ||
    (typeof meta.organization_id === "string" && meta.organization_id) ||
    null;
  const productKey =
    (typeof meta.product_key === "string" && meta.product_key) ||
    (typeof meta.aipify_product_key === "string" && meta.aipify_product_key) ||
    (typeof meta.offer_key === "string" && meta.offer_key) ||
    null;

  // Prefer provider paid / created timestamps over webhook ingestion time.
  let paidAtIso: string | null = null;
  const statusTransitions =
    row.status_transitions &&
    typeof row.status_transitions === "object" &&
    !Array.isArray(row.status_transitions)
      ? (row.status_transitions as Record<string, unknown>)
      : null;
  const paidUnix =
    (typeof statusTransitions?.paid_at === "number" && statusTransitions.paid_at) ||
    (typeof row.created === "number" && row.created) ||
    null;
  if (typeof paidUnix === "number" && Number.isFinite(paidUnix) && paidUnix > 0) {
    paidAtIso = new Date(paidUnix * 1000).toISOString();
  }

  if (typeof amountTotal !== "number" || !Number.isFinite(amountTotal)) {
    return { amountMajor: null, currency, organizationId, productKey, paidAtIso };
  }
  return { amountMajor: amountTotal / 100, currency, organizationId, productKey, paidAtIso };
}
