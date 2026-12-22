/**
 * CSP seller Leads + Mine kunder view model — pure, client-safe, no I/O.
 *
 * Reads ONLY what the partner-scoped APIs returned. The APIs never send the customer
 * organisation id, payment method or invoice data, and these parsers never read them either.
 * Anything absent stays `null` so the UI never fabricates sales, money or dates.
 */

export type CspLeadRow = {
  id: string | null;
  linkCode: string | null;
  channel: string | null;
  attributedAt: string | null;
  registeredAt: string | null;
  windowExpiresAt: string | null;
  /** Latest qualified sale for this lead's customer (if any). */
  productKey: string | null;
  saleStatus: string | null;
};

export type CspCustomerRow = {
  id: string | null;
  productKey: string | null;
  status: string | null;
  paidPeriodsCount: number | null;
  snapshotAmount: number | null;
  snapshotCurrency: string | null;
  attributedAt: string | null;
  firstConfirmedAt: string | null;
};

export type CspLeadStage = "converted" | "window_open" | "window_expired" | "unknown";

export type CspReferralWindowStatus = "open" | "expired" | "unknown";

export type CspCommissionQualification =
  | "awaiting_second_payment"
  | "being_verified"
  | "qualified"
  | "not_qualified"
  | "unknown";

export const CSP_LEAD_STAGES: readonly CspLeadStage[] = ["converted", "window_open", "window_expired", "unknown"];
export const CSP_COMMISSION_QUALIFICATIONS: readonly CspCommissionQualification[] = [
  "awaiting_second_payment",
  "being_verified",
  "qualified",
  "not_qualified",
  "unknown",
];

function rec(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
function s(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}
function n(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}
function list(payload: unknown, key: string): unknown[] {
  if (Array.isArray(payload)) return payload;
  const inner = rec(payload)[key];
  return Array.isArray(inner) ? inner : [];
}

/** Partner-visible lead columns only — customer organisation identity is never read. */
export function parseCspLeadRows(payload: unknown): CspLeadRow[] {
  return list(payload, "leads").map((item) => {
    const r = rec(item);
    return {
      id: s(r.id),
      linkCode: s(r.link_code),
      channel: s(r.channel),
      attributedAt: s(r.attributed_at),
      registeredAt: s(r.registered_at),
      windowExpiresAt: s(r.window_expires_at),
      productKey: s(r.product_key),
      saleStatus: s(r.sale_status),
    };
  });
}

/** Attributed customer portfolio. Never reads organisation ids or private contact data. */
export function parseCspAttributedCustomerRows(payload: unknown): CspLeadRow[] {
  return list(payload, "attributed_customers").map((item) => {
    const r = rec(item);
    return {
      id: s(r.id),
      linkCode: s(r.link_code),
      channel: s(r.channel),
      attributedAt: s(r.attributed_at),
      registeredAt: s(r.registered_at),
      windowExpiresAt: s(r.window_expires_at),
      productKey: s(r.product_key),
      saleStatus: s(r.sale_status),
    };
  });
}

/** Partner-visible sale columns only — no payment method, invoice or customer organisation data. */
export function parseCspCustomerRows(payload: unknown): CspCustomerRow[] {
  return list(payload, "customers").map((item) => {
    const r = rec(item);
    return {
      id: s(r.id),
      productKey: s(r.product_key),
      status: s(r.status),
      paidPeriodsCount: n(r.paid_periods_count),
      snapshotAmount: n(r.snapshot_amount),
      snapshotCurrency: s(r.snapshot_currency),
      attributedAt: s(r.attributed_at),
      firstConfirmedAt: s(r.first_confirmed_at),
    };
  });
}

/**
 * Business stage of a lead. A lead with a qualified sale is `converted`; otherwise the 90-day
 * attribution window decides open/expired. Unparseable dates are `unknown`, never guessed.
 */
export function deriveCspLeadStage(row: CspLeadRow, now: Date = new Date()): CspLeadStage {
  if (row.saleStatus !== null) return "converted";
  const windowStatus = deriveCspReferralWindowStatus(row.windowExpiresAt, now);
  if (windowStatus === "open") return "window_open";
  if (windowStatus === "expired") return "window_expired";
  return "unknown";
}

/**
 * Referral-window validity from Core `window_expires_at`.
 * This is not customer-attribution duration for later direct purchases.
 */
export function deriveCspReferralWindowStatus(
  windowExpiresAt: string | null,
  now: Date = new Date(),
): CspReferralWindowStatus {
  if (!windowExpiresAt) return "unknown";
  const expires = new Date(windowExpiresAt).getTime();
  if (Number.isNaN(expires)) return "unknown";
  return expires > now.getTime() ? "open" : "expired";
}

/**
 * Commission qualification derived from Core's sale status. Core is authoritative: paid periods
 * are never used to promote a sale to `qualified` when the status says otherwise.
 */
export function deriveCspCommissionQualification(status: string | null): CspCommissionQualification {
  switch (status) {
    case "registered_awaiting_second_payment":
      return "awaiting_second_payment";
    case "pending_possible":
      return "being_verified";
    case "earned":
    case "approved_for_payout":
    case "queued_for_payout":
    case "paid":
      return "qualified";
    case "reversed":
    case "rejected":
      return "not_qualified";
    default:
      return "unknown";
  }
}

/** Paid periods recorded by Core. Qualification itself still comes from sale status. */
export function cspPaidPeriodProgress(paidPeriodsCount: number | null): { paid: number } | null {
  if (paidPeriodsCount === null || paidPeriodsCount < 0) return null;
  return { paid: Math.floor(paidPeriodsCount) };
}

function norm(v: string): string {
  return v.trim().toLocaleLowerCase();
}

function matchesQuery(haystack: Array<string | null | undefined>, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  return haystack.some((part) => typeof part === "string" && norm(part).includes(q));
}

export function uniqueCspProductKeys(rows: Array<{ productKey: string | null }>): string[] {
  return [...new Set(rows.map((row) => row.productKey).filter((key): key is string => Boolean(key)))].sort();
}

export function uniqueCspCurrencies(rows: Array<{ snapshotCurrency: string | null }>): string[] {
  return [...new Set(rows.map((row) => row.snapshotCurrency).filter((key): key is string => Boolean(key)))].sort();
}

function parseSellerListInstant(iso: string): Date | null {
  const trimmed = iso.trim();
  if (!trimmed) return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)
      ? `${trimmed.replace(" ", "T")}Z`
      : trimmed;
  const value = new Date(normalized);
  return Number.isNaN(value.getTime()) ? null : value;
}

/** User timezone for seller-list calendar dates. Stored Core time stays UTC. */
export function sellerListDisplayTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone?.trim();
    return zone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Calendar date for a stored UTC timestamp in the user timezone. Missing or invalid dates stay null. */
export function cspRowLocalDate(iso: string | null, timeZone = sellerListDisplayTimeZone()): string | null {
  if (!iso) return null;
  const value = parseSellerListInstant(iso);
  if (!value) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

export function matchesCspDateRange(iso: string | null, from?: string, to?: string): boolean {
  const start = from?.trim() ?? "";
  const end = to?.trim() ?? "";
  if (!start && !end) return true;
  const local = cspRowLocalDate(iso);
  if (!local) return false;
  if (start && local < start) return false;
  if (end && local > end) return false;
  return true;
}

/** Keep a row when any actual stored date falls in range. Missing dates never invent a match. */
export function matchesAnyCspDateRange(
  values: Array<string | null>,
  from?: string,
  to?: string,
): boolean {
  const start = from?.trim() ?? "";
  const end = to?.trim() ?? "";
  if (!start && !end) return true;
  return values.some((value) => value !== null && matchesCspDateRange(value, from, to));
}

export type CspLeadFilter = {
  query?: string;
  /** `all` or empty keeps every stage. */
  stage?: CspLeadStage | "all";
  /** `all` or empty keeps every product. Rows without a product stay visible only for `all`. */
  productKey?: string | "all";
  dateFrom?: string;
  dateTo?: string;
  now?: Date;
  /** Localised display text that should also be searchable (product title, channel label, stage label). */
  productNames?: Record<string, string>;
  channelLabels?: Record<string, string>;
  stageLabels?: Partial<Record<CspLeadStage, string>>;
};

export function filterCspLeadRows(rows: CspLeadRow[], filter: CspLeadFilter): CspLeadRow[] {
  const now = filter.now ?? new Date();
  return rows.filter((row) => {
    const stage = deriveCspLeadStage(row, now);
    if (filter.stage && filter.stage !== "all" && stage !== filter.stage) return false;
    if (filter.productKey && filter.productKey !== "all" && row.productKey !== filter.productKey) return false;
    if (!matchesCspDateRange(row.registeredAt ?? row.attributedAt, filter.dateFrom, filter.dateTo)) return false;
    return matchesQuery(
      [
        row.linkCode,
        row.channel,
        row.productKey,
        row.productKey ? filter.productNames?.[row.productKey] : null,
        row.channel ? filter.channelLabels?.[row.channel] : null,
        filter.stageLabels?.[stage],
      ],
      filter.query ?? "",
    );
  });
}

export type CspCustomerFilter = {
  query?: string;
  qualification?: CspCommissionQualification | "all";
  /** `all` or empty keeps every product. Rows without a product stay visible only for `all`. */
  productKey?: string | "all";
  currency?: string | "all";
  dateFrom?: string;
  dateTo?: string;
  productNames?: Record<string, string>;
  qualificationLabels?: Partial<Record<CspCommissionQualification, string>>;
  statusLabels?: Record<string, string>;
};

export function filterCspCustomerRows(rows: CspCustomerRow[], filter: CspCustomerFilter): CspCustomerRow[] {
  return rows.filter((row) => {
    const qualification = deriveCspCommissionQualification(row.status);
    if (filter.qualification && filter.qualification !== "all" && qualification !== filter.qualification) return false;
    if (filter.productKey && filter.productKey !== "all" && row.productKey !== filter.productKey) return false;
    if (filter.currency && filter.currency !== "all" && row.snapshotCurrency !== filter.currency) return false;
    if (!matchesAnyCspDateRange([row.attributedAt, row.firstConfirmedAt], filter.dateFrom, filter.dateTo)) {
      return false;
    }
    return matchesQuery(
      [
        row.productKey,
        row.productKey ? filter.productNames?.[row.productKey] : null,
        row.status ? filter.statusLabels?.[row.status] : null,
        filter.qualificationLabels?.[qualification],
      ],
      filter.query ?? "",
    );
  });
}
