/**
 * Platform dashboard — today's sales / new customers (Europe/Oslo day boundary).
 * Zero only when a real aggregate is computed. Missing inputs → unavailable.
 * Platform-own and known internal orgs are excluded from both metrics.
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
  createdAtIso: string;
  providerEventId: string | null;
};

export type DailyCommerceOrgRow = {
  organizationId: string;
  createdAtIso: string;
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

export function buildDailyCommerceMetrics(input: {
  now?: Date;
  sales: DailyCommerceSaleRow[];
  newOrgs: DailyCommerceOrgRow[];
}): DailyCommerceMetrics {
  const bounds = europeOsloDayBounds(input.now ?? new Date());
  const salesInDay = input.sales.filter((row) => {
    const t = Date.parse(row.createdAtIso);
    if (Number.isNaN(t)) return false;
    if (t < bounds.start.getTime() || t >= bounds.end.getTime()) return false;
    if (isExcludedCommerceOrg(row.organizationId)) return false;
    return true;
  });

  const byCurrency: Record<string, number> = {};
  const seenEvents = new Set<string>();
  for (const row of salesInDay) {
    const key = row.providerEventId?.trim() || `${row.organizationId}:${row.createdAtIso}:${row.amountMajor}`;
    if (seenEvents.has(key)) continue;
    seenEvents.add(key);
    const currency = (row.currency ?? "").trim().toUpperCase();
    if (!currency || row.amountMajor == null || !Number.isFinite(row.amountMajor)) continue;
    byCurrency[currency] = (byCurrency[currency] ?? 0) + row.amountMajor;
  }

  const currencies = Object.keys(byCurrency);
  const todaysSalesCount = readNonNegativeCount(seenEvents.size);
  let todaysSalesGrossDisplay: LiveCount = { state: "unavailable" };
  let todaysSalesCurrency: string | null = null;
  if (currencies.length === 1) {
    todaysSalesCurrency = currencies[0]!;
    todaysSalesGrossDisplay = readNonNegativeCount(byCurrency[todaysSalesCurrency]);
  } else if (currencies.length === 0 && salesInDay.length === 0) {
    todaysSalesGrossDisplay = { state: "value", value: 0 };
  }

  const newOrgs = input.newOrgs.filter((row) => {
    if (isExcludedCommerceOrg(row.organizationId)) return false;
    const t = Date.parse(row.createdAtIso);
    if (Number.isNaN(t)) return false;
    return t >= bounds.start.getTime() && t < bounds.end.getTime();
  });
  const uniqueOrgs = new Set(newOrgs.map((o) => o.organizationId));

  return {
    dayStartIso: bounds.startIso,
    dayEndIso: bounds.endIso,
    timezone: PLATFORM_DAILY_METRICS_TIMEZONE,
    todaysSalesCount,
    todaysSalesGrossByCurrency: byCurrency,
    todaysSalesGrossDisplay,
    todaysSalesCurrency,
    todaysNewCustomers: readNonNegativeCount(uniqueOrgs.size),
  };
}

export function extractCheckoutAmountMajor(rawPayload: unknown): {
  amountMajor: number | null;
  currency: string | null;
  organizationId: string | null;
} {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return { amountMajor: null, currency: null, organizationId: null };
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
  if (typeof amountTotal !== "number" || !Number.isFinite(amountTotal)) {
    return { amountMajor: null, currency, organizationId };
  }
  return { amountMajor: amountTotal / 100, currency, organizationId };
}
