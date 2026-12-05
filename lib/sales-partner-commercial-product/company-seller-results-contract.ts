/**
 * Company-level seller results — Core read contract for Agent 2 (#802).
 * V2 corrects V1: Integrity V2 eligibility predicates, orders≠invoices,
 * program-wide availability vs page empty, company totals ≠ page slice.
 * Distinct from personal `merchant_seller_overview_v1`.
 */

import { MERCHANT_SETTLEMENT_ELIGIBILITY } from "./merchant-ledger-contracts";
import { MERCHANT_LEDGER_CORE_READY } from "./merchant-ledger-status";

/** Breaking vs V1 aggregates — Agent 2 must consume this definition. */
export const COMPANY_SELLER_RESULTS_DEFINITION =
  "merchant_company_seller_results_v2" as const;

export const COMPANY_SELLER_RESULTS_RPC =
  "list_sales_partner_merchant_company_seller_results" as const;

/** Superseded — do not apply. */
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1 =
  "supabase/migrations/candidates/20261205013000_sales_partner_merchant_company_seller_results_v1.sql" as const;

export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256 =
  "c938ce7cb1309d431fd85f06a10dc004eaf8b81bf08f2f52274e0d6bbd7771ac" as const;

export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE =
  "supabase/migrations/candidates/20261205020000_sales_partner_merchant_company_seller_results_v2.sql" as const;

/** Keep in sync with shasum -a 256 of V2 candidate. */
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256 =
  "f5293d6767d70a8dd21c6d48029df1477847330feec87e944d3b78400c46822b" as const;

export const COMPANY_SELLER_RESULTS_ROLLBACK =
  "scripts/production/scc-company-seller-results-v2-rollback-nondestructive.sql" as const;

export const COMPANY_SELLER_RESULTS_ROLLBACK_SHA256 =
  "4d884af2c5cf00350f0a9c29a35dfa011cd4a0e95257b41328901b51da266201" as const;

export type CompanySellerResultsAvailability =
  | "populated"
  | "empty_verified"
  | "unavailable";

export type CompanySellerPageState = "has_rows" | "page_empty";

export type CompanySellerActiveStatus =
  | "active"
  | "invited"
  | "suspended"
  | "inactive"
  | "other";

/** Minor units keyed by ISO 4217 — never sum across currencies. */
export type MoneyMinorByCurrency = Record<string, number>;

export type CompanySellerResultRow = {
  sellerMembershipId: string;
  sellerUserId: string | null;
  displayName: string | null;
  activeStatus: CompanySellerActiveStatus;
  /**
   * Distinct provider_order_id with unblocked order_paid in period.
   * Not equal to invoice count.
   */
  verifiedOrdersCount: number;
  /** Distinct provider_order_id with unblocked subscription_invoice_paid. */
  verifiedInvoicesCount: number;
  /** verifiedOrdersCount + verifiedInvoicesCount (distinct economic keys per kind). */
  verifiedSalesCount: number;
  /**
   * Sum of payable rows' net_eligible_minor when the economic order is not
   * blocked by a later refund/chargeback/cancel (Integrity V2 eligibility).
   * Assumes Agent 1 keeps net_eligible_minor current on the payable row for
   * partial refunds; company results do not invent adjustment math.
   */
  netEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionPendingMinorByCurrency: MoneyMinorByCurrency;
  commissionEarnedMinorByCurrency: MoneyMinorByCurrency;
  /** Mirrors _sp_merchant_conversion_settlement_eligible predicates. */
  commissionEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionSettledMinorByCurrency: MoneyMinorByCurrency;
  refundChargebackCount: number;
  refundChargebackMinorByCurrency: MoneyMinorByCurrency;
  /** Latest conversion/settlement source timestamp for this seller in period. */
  sourceUpdatedAt: string | null;
};

export type CompanySellerProgramTotals = {
  totalSellers: number;
  sellersWithActivity: number;
  verifiedOrdersCount: number;
  verifiedInvoicesCount: number;
  verifiedSalesCount: number;
  netEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionPendingMinorByCurrency: MoneyMinorByCurrency;
  commissionEarnedMinorByCurrency: MoneyMinorByCurrency;
  commissionEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionSettledMinorByCurrency: MoneyMinorByCurrency;
  refundChargebackCount: number;
  refundChargebackMinorByCurrency: MoneyMinorByCurrency;
  /** Max sourceUpdatedAt across all sellers in period — not generatedAt. */
  sourceFreshnessAt: string | null;
};

export type CompanySellerResultsContract = {
  definition: typeof COMPANY_SELLER_RESULTS_DEFINITION;
  ok: boolean;
  reason?: string;
  /** Program-wide: populated | empty_verified | unavailable — never from page alone. */
  availability: CompanySellerResultsAvailability;
  /** Current page only. */
  pageState: CompanySellerPageState;
  programId: string | null;
  programKey: "tenant_commercial";
  period: { startIso: string | null; endIso: string | null };
  pagination: {
    limit: number;
    offset: number;
    totalSellers: number;
  };
  /** Program-wide totals — not derived from the current page slice. */
  programTotals: CompanySellerProgramTotals;
  rows: CompanySellerResultRow[];
  /** Response build time — not a ledger source proof. */
  generatedAt: string;
  moneyTransfer: false;
  notPersonalSellerOverview: true;
};

export type CompanySellerResultsEventInput = {
  id: string;
  seller_membership_id: string | null;
  provider_order_id: string;
  event_kind: string;
  currency: string;
  net_eligible_minor: number;
  commission_minor: number | null;
  status: string;
  occurred_at: string;
  actively_reserved?: boolean;
};

export type CompanySellerResultsSettlementInput = {
  id: string;
  seller_membership_id: string | null;
  currency: string;
  amount_minor: number;
  status: string;
  created_at: string;
  confirmed_at: string | null;
};

export type CompanySellerMembershipInput = {
  membershipId: string;
  sellerUserId: string | null;
  displayName: string | null;
  role: string;
  status: string;
};

const PAYABLE_KINDS = new Set<string>([
  ...MERCHANT_SETTLEMENT_ELIGIBILITY.payableEventKinds,
]);

const BLOCKING_KINDS = new Set<string>([
  ...MERCHANT_SETTLEMENT_ELIGIBILITY.blockingAdjustmentKinds,
]);

const PENDING_EARNING = new Set([
  "registered",
  "pending_qualification",
  "awaiting_qualification",
]);

function addMoney(
  bag: MoneyMinorByCurrency,
  currency: string,
  amount: number,
): void {
  if (!Number.isFinite(amount) || amount === 0) return;
  const cur = (currency || "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(cur)) return;
  bag[cur] = (bag[cur] ?? 0) + amount;
}

function mergeMoney(
  into: MoneyMinorByCurrency,
  from: MoneyMinorByCurrency,
): void {
  for (const [cur, amt] of Object.entries(from)) addMoney(into, cur, amt);
}

function mapActiveStatus(raw: string): CompanySellerActiveStatus {
  if (raw === "active") return "active";
  if (raw === "invited") return "invited";
  if (raw === "suspended") return "suspended";
  if (raw === "inactive" || raw === "removed" || raw === "declined") {
    return "inactive";
  }
  return "other";
}

function inPeriod(
  iso: string,
  startIso: string | null,
  endIso: string | null,
): boolean {
  if (startIso && iso < startIso) return false;
  if (endIso && iso > endIso) return false;
  return true;
}

function emptyRow(m: CompanySellerMembershipInput): CompanySellerResultRow {
  return {
    sellerMembershipId: m.membershipId,
    sellerUserId: m.sellerUserId,
    displayName: m.displayName,
    activeStatus: mapActiveStatus(m.status),
    verifiedOrdersCount: 0,
    verifiedInvoicesCount: 0,
    verifiedSalesCount: 0,
    netEligibleMinorByCurrency: {},
    commissionPendingMinorByCurrency: {},
    commissionEarnedMinorByCurrency: {},
    commissionEligibleMinorByCurrency: {},
    commissionSettledMinorByCurrency: {},
    refundChargebackCount: 0,
    refundChargebackMinorByCurrency: {},
    sourceUpdatedAt: null,
  };
}

function emptyTotals(totalSellers: number): CompanySellerProgramTotals {
  return {
    totalSellers,
    sellersWithActivity: 0,
    verifiedOrdersCount: 0,
    verifiedInvoicesCount: 0,
    verifiedSalesCount: 0,
    netEligibleMinorByCurrency: {},
    commissionPendingMinorByCurrency: {},
    commissionEarnedMinorByCurrency: {},
    commissionEligibleMinorByCurrency: {},
    commissionSettledMinorByCurrency: {},
    refundChargebackCount: 0,
    refundChargebackMinorByCurrency: {},
    sourceFreshnessAt: null,
  };
}

function bumpSource(row: CompanySellerResultRow, iso: string): void {
  if (!row.sourceUpdatedAt || iso > row.sourceUpdatedAt) {
    row.sourceUpdatedAt = iso;
  }
}

function rowHasActivity(r: CompanySellerResultRow): boolean {
  return (
    r.verifiedSalesCount > 0 ||
    r.refundChargebackCount > 0 ||
    Object.keys(r.commissionSettledMinorByCurrency).length > 0 ||
    Object.keys(r.commissionPendingMinorByCurrency).length > 0 ||
    Object.keys(r.commissionEarnedMinorByCurrency).length > 0
  );
}

/**
 * Integrity V2: later blocking adj on same provider_order_id blocks settlement.
 * Matches `_sp_merchant_conversion_settlement_eligible` (order-scoped, not seller-scoped).
 */
export function isPayableEventBlockedByAdjustment(
  event: CompanySellerResultsEventInput,
  allEvents: CompanySellerResultsEventInput[],
): boolean {
  if (!PAYABLE_KINDS.has(event.event_kind)) return true;
  return allEvents.some(
    (adj) =>
      adj.id !== event.id &&
      adj.provider_order_id === event.provider_order_id &&
      BLOCKING_KINDS.has(adj.event_kind) &&
      adj.occurred_at >= event.occurred_at,
  );
}

export function isSettlementEligibleEvent(
  event: CompanySellerResultsEventInput,
  allEvents: CompanySellerResultsEventInput[],
): boolean {
  if (event.status !== "earned") return false;
  if (!PAYABLE_KINDS.has(event.event_kind)) return false;
  if ((event.commission_minor ?? 0) <= 0) return false;
  if (event.actively_reserved) return false;
  if (isPayableEventBlockedByAdjustment(event, allEvents)) return false;
  return true;
}

/**
 * Pure aggregation. Membership directory defines the seller set.
 * Program totals use all sellers; page is a slice only.
 */
export function aggregateCompanySellerResults(input: {
  memberships: CompanySellerMembershipInput[];
  events: CompanySellerResultsEventInput[];
  settlements: CompanySellerResultsSettlementInput[];
  period?: { startIso?: string | null; endIso?: string | null };
  limit?: number;
  offset?: number;
  programId: string | null;
  generatedAt?: string;
  coreReady?: boolean;
}): CompanySellerResultsContract {
  const coreReady = input.coreReady ?? MERCHANT_LEDGER_CORE_READY;
  const startIso = input.period?.startIso ?? null;
  const endIso = input.period?.endIso ?? null;
  const limit = Math.max(1, Math.min(input.limit ?? 100, 500));
  const offset = Math.max(0, input.offset ?? 0);
  const generatedAt = input.generatedAt ?? new Date().toISOString();

  if (!coreReady) {
    return {
      definition: COMPANY_SELLER_RESULTS_DEFINITION,
      ok: false,
      reason: "merchant_ledger_core_pending",
      availability: "unavailable",
      pageState: "page_empty",
      programId: input.programId,
      programKey: "tenant_commercial",
      period: { startIso, endIso },
      pagination: { limit, offset, totalSellers: 0 },
      programTotals: emptyTotals(0),
      rows: [],
      generatedAt,
      moneyTransfer: false,
      notPersonalSellerOverview: true,
    };
  }

  const sellers = input.memberships.filter((m) => m.role === "seller");
  const byId = new Map<string, CompanySellerResultRow>();
  for (const m of sellers) byId.set(m.membershipId, emptyRow(m));

  const periodEvents = input.events.filter((e) =>
    inPeriod(e.occurred_at, startIso, endIso),
  );

  for (const e of periodEvents) {
    const mid = e.seller_membership_id;
    if (!mid || !byId.has(mid)) continue;
    const row = byId.get(mid)!;
    bumpSource(row, e.occurred_at);

    if (BLOCKING_KINDS.has(e.event_kind)) {
      row.refundChargebackCount += 1;
      addMoney(
        row.refundChargebackMinorByCurrency,
        e.currency,
        Math.abs(e.net_eligible_minor || 0),
      );
      continue;
    }

    if (!PAYABLE_KINDS.has(e.event_kind)) continue;
    if (isPayableEventBlockedByAdjustment(e, input.events)) continue;

    if (e.event_kind === "order_paid") {
      /* counted via distinct sets below */
    }

    const commission = e.commission_minor ?? 0;
    if (PENDING_EARNING.has(e.status)) {
      addMoney(row.commissionPendingMinorByCurrency, e.currency, commission);
    }
    if (e.status === "earned") {
      addMoney(row.commissionEarnedMinorByCurrency, e.currency, commission);
    }
    if (isSettlementEligibleEvent(e, input.events)) {
      addMoney(row.commissionEligibleMinorByCurrency, e.currency, commission);
    }
    addMoney(row.netEligibleMinorByCurrency, e.currency, e.net_eligible_minor || 0);
  }

  // Distinct economic orders / invoices per seller (unblocked payables only).
  for (const row of byId.values()) {
    const mid = row.sellerMembershipId;
    const orderIds = new Set<string>();
    const invoiceIds = new Set<string>();
    for (const e of periodEvents) {
      if (e.seller_membership_id !== mid) continue;
      if (!PAYABLE_KINDS.has(e.event_kind)) continue;
      if (isPayableEventBlockedByAdjustment(e, input.events)) continue;
      if (e.event_kind === "order_paid") orderIds.add(e.provider_order_id);
      if (e.event_kind === "subscription_invoice_paid") {
        invoiceIds.add(e.provider_order_id);
      }
    }
    row.verifiedOrdersCount = orderIds.size;
    row.verifiedInvoicesCount = invoiceIds.size;
    row.verifiedSalesCount = orderIds.size + invoiceIds.size;
  }

  for (const s of input.settlements) {
    const mid = s.seller_membership_id;
    if (!mid || !byId.has(mid)) continue;
    const ts = s.confirmed_at || s.created_at;
    if (!inPeriod(ts, startIso, endIso)) continue;
    const row = byId.get(mid)!;
    bumpSource(row, ts);
    if (s.status === "paid" || s.status === "confirmed") {
      addMoney(row.commissionSettledMinorByCurrency, s.currency, s.amount_minor || 0);
    }
  }

  const allRows = [...byId.values()].sort((a, b) =>
    a.sellerMembershipId.localeCompare(b.sellerMembershipId),
  );

  const programTotals = emptyTotals(sellers.length);
  for (const r of allRows) {
    if (rowHasActivity(r)) programTotals.sellersWithActivity += 1;
    programTotals.verifiedOrdersCount += r.verifiedOrdersCount;
    programTotals.verifiedInvoicesCount += r.verifiedInvoicesCount;
    programTotals.verifiedSalesCount += r.verifiedSalesCount;
    programTotals.refundChargebackCount += r.refundChargebackCount;
    mergeMoney(programTotals.netEligibleMinorByCurrency, r.netEligibleMinorByCurrency);
    mergeMoney(
      programTotals.commissionPendingMinorByCurrency,
      r.commissionPendingMinorByCurrency,
    );
    mergeMoney(
      programTotals.commissionEarnedMinorByCurrency,
      r.commissionEarnedMinorByCurrency,
    );
    mergeMoney(
      programTotals.commissionEligibleMinorByCurrency,
      r.commissionEligibleMinorByCurrency,
    );
    mergeMoney(
      programTotals.commissionSettledMinorByCurrency,
      r.commissionSettledMinorByCurrency,
    );
    mergeMoney(
      programTotals.refundChargebackMinorByCurrency,
      r.refundChargebackMinorByCurrency,
    );
    if (
      r.sourceUpdatedAt &&
      (!programTotals.sourceFreshnessAt ||
        r.sourceUpdatedAt > programTotals.sourceFreshnessAt)
    ) {
      programTotals.sourceFreshnessAt = r.sourceUpdatedAt;
    }
  }

  const page = allRows.slice(offset, offset + limit);
  const availability: CompanySellerResultsAvailability =
    sellers.length === 0 || programTotals.sellersWithActivity === 0
      ? "empty_verified"
      : "populated";

  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: true,
    availability,
    pageState: page.length === 0 ? "page_empty" : "has_rows",
    programId: input.programId,
    programKey: "tenant_commercial",
    period: { startIso, endIso },
    pagination: {
      limit,
      offset,
      totalSellers: sellers.length,
    },
    programTotals,
    rows: page,
    generatedAt,
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}

export function companySellerResultsUnavailable(
  reason: string,
  generatedAt = new Date().toISOString(),
): CompanySellerResultsContract {
  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: false,
    reason,
    availability: "unavailable",
    pageState: "page_empty",
    programId: null,
    programKey: "tenant_commercial",
    period: { startIso: null, endIso: null },
    pagination: { limit: 0, offset: 0, totalSellers: 0 },
    programTotals: emptyTotals(0),
    rows: [],
    generatedAt,
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}

/** @deprecated V1 name — maps to V2. */
export const COMPANY_SELLER_RESULTS_DEFINITION_V1_ALIAS =
  "merchant_company_seller_results_v1" as const;

function asMoneyBag(value: unknown): MoneyMinorByCurrency {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: MoneyMinorByCurrency = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const cur = k.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(cur)) continue;
    const n = typeof v === "number" ? v : Number(v);
    if (Number.isFinite(n)) out[cur] = n;
  }
  return out;
}

function asInt(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function asIso(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value;
}

/** Map Core RPC jsonb (snake_case) → typed camelCase contract. */
export function mapCompanySellerResultsFromRpc(
  raw: unknown,
): CompanySellerResultsContract {
  if (!raw || typeof raw !== "object") {
    return companySellerResultsUnavailable("ledger_query_failed");
  }
  const bag = raw as Record<string, unknown>;
  if (bag.ok === false) {
    return companySellerResultsUnavailable(
      typeof bag.reason === "string" ? bag.reason : "ledger_query_failed",
      asIso(bag.generated_at) ?? undefined,
    );
  }

  const period =
    bag.period && typeof bag.period === "object"
      ? (bag.period as Record<string, unknown>)
      : {};
  const pagination =
    bag.pagination && typeof bag.pagination === "object"
      ? (bag.pagination as Record<string, unknown>)
      : {};
  const totalsRaw =
    bag.program_totals && typeof bag.program_totals === "object"
      ? (bag.program_totals as Record<string, unknown>)
      : {};
  const rowsRaw = Array.isArray(bag.rows) ? bag.rows : [];

  const availability =
    bag.availability === "populated" ||
    bag.availability === "empty_verified" ||
    bag.availability === "unavailable"
      ? bag.availability
      : "unavailable";
  const pageState =
    bag.page_state === "has_rows" || bag.page_state === "page_empty"
      ? bag.page_state
      : rowsRaw.length === 0
        ? "page_empty"
        : "has_rows";

  const rows: CompanySellerResultRow[] = rowsRaw.map((row) => {
    const r =
      row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    const statusRaw = typeof r.active_status === "string" ? r.active_status : "other";
    const activeStatus: CompanySellerActiveStatus =
      statusRaw === "active" ||
      statusRaw === "invited" ||
      statusRaw === "suspended" ||
      statusRaw === "inactive"
        ? statusRaw
        : "other";
    return {
      sellerMembershipId: String(r.seller_membership_id ?? ""),
      sellerUserId:
        typeof r.seller_user_id === "string" ? r.seller_user_id : null,
      displayName: typeof r.display_name === "string" ? r.display_name : null,
      activeStatus,
      verifiedOrdersCount: asInt(r.verified_orders_count),
      verifiedInvoicesCount: asInt(r.verified_invoices_count),
      verifiedSalesCount: asInt(r.verified_sales_count),
      netEligibleMinorByCurrency: asMoneyBag(r.net_eligible_minor_by_currency),
      commissionPendingMinorByCurrency: asMoneyBag(
        r.commission_pending_minor_by_currency,
      ),
      commissionEarnedMinorByCurrency: asMoneyBag(
        r.commission_earned_minor_by_currency,
      ),
      commissionEligibleMinorByCurrency: asMoneyBag(
        r.commission_eligible_minor_by_currency,
      ),
      commissionSettledMinorByCurrency: asMoneyBag(
        r.commission_settled_minor_by_currency,
      ),
      refundChargebackCount: asInt(r.refund_chargeback_count),
      refundChargebackMinorByCurrency: asMoneyBag(
        r.refund_chargeback_minor_by_currency,
      ),
      sourceUpdatedAt: asIso(r.source_updated_at),
    };
  });

  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: true,
    availability,
    pageState,
    programId: typeof bag.program_id === "string" ? bag.program_id : null,
    programKey: "tenant_commercial",
    period: {
      startIso: asIso(period.start_iso),
      endIso: asIso(period.end_iso),
    },
    pagination: {
      limit: asInt(pagination.limit, 100),
      offset: asInt(pagination.offset, 0),
      totalSellers: asInt(pagination.total_sellers),
    },
    programTotals: {
      totalSellers: asInt(totalsRaw.total_sellers),
      sellersWithActivity: asInt(totalsRaw.sellers_with_activity),
      verifiedOrdersCount: asInt(totalsRaw.verified_orders_count),
      verifiedInvoicesCount: asInt(totalsRaw.verified_invoices_count),
      verifiedSalesCount: asInt(totalsRaw.verified_sales_count),
      netEligibleMinorByCurrency: asMoneyBag(
        totalsRaw.net_eligible_minor_by_currency,
      ),
      commissionPendingMinorByCurrency: asMoneyBag(
        totalsRaw.commission_pending_minor_by_currency,
      ),
      commissionEarnedMinorByCurrency: asMoneyBag(
        totalsRaw.commission_earned_minor_by_currency,
      ),
      commissionEligibleMinorByCurrency: asMoneyBag(
        totalsRaw.commission_eligible_minor_by_currency,
      ),
      commissionSettledMinorByCurrency: asMoneyBag(
        totalsRaw.commission_settled_minor_by_currency,
      ),
      refundChargebackCount: asInt(totalsRaw.refund_chargeback_count),
      refundChargebackMinorByCurrency: asMoneyBag(
        totalsRaw.refund_chargeback_minor_by_currency,
      ),
      sourceFreshnessAt: asIso(totalsRaw.source_freshness_at),
    },
    rows,
    generatedAt: asIso(bag.generated_at) ?? new Date().toISOString(),
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}
