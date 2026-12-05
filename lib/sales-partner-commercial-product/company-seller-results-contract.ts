/**
 * Company-level seller results — Core read contract for Agent 2.
 * V3: historical confirmed sales ≠ current net/eligible; adjustments separate;
 * economic key = provider + provider_order_id; half-open period; Integrity parity.
 * V1/V2 SQL candidates HOLD — do not apply. Distinct from personal seller overview.
 */

import { MERCHANT_SETTLEMENT_ELIGIBILITY } from "./merchant-ledger-contracts";
import { MERCHANT_LEDGER_CORE_READY } from "./merchant-ledger-status";

export const COMPANY_SELLER_RESULTS_DEFINITION =
  "merchant_company_seller_results_v3" as const;

export const COMPANY_SELLER_RESULTS_RPC =
  "list_sales_partner_merchant_company_seller_results" as const;

/** HOLD — do not apply. */
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1 =
  "supabase/migrations/candidates/20261205013000_sales_partner_merchant_company_seller_results_v1.sql" as const;
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V1_SHA256 =
  "c938ce7cb1309d431fd85f06a10dc004eaf8b81bf08f2f52274e0d6bbd7771ac" as const;

/** HOLD — do not apply. */
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V2 =
  "supabase/migrations/candidates/20261205020000_sales_partner_merchant_company_seller_results_v2.sql" as const;
export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_V2_SHA256 =
  "f5293d6767d70a8dd21c6d48029df1477847330feec87e944d3b78400c46822b" as const;

export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE =
  "supabase/migrations/candidates/20261205030000_sales_partner_merchant_company_seller_results_v3.sql" as const;

export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE_SHA256 =
  "90d7f503056a18eee1f44655eebe8c9e26251a83fa12e6d92bab00c003069aad" as const;

export const COMPANY_SELLER_RESULTS_ROLLBACK =
  "scripts/production/scc-company-seller-results-v3-rollback-nondestructive.sql" as const;

export const COMPANY_SELLER_RESULTS_ROLLBACK_SHA256 =
  "d3673242d59f89b18a8b109e1f5f529d85174dc02412f734ce7fe94a04d2e3b0" as const;

/** Half-open [start, end). Null bound = unbounded. */
export const COMPANY_SELLER_RESULTS_PERIOD_BOUND =
  "half_open_start_inclusive_end_exclusive" as const;

/**
 * Core does not join auth/email for display names.
 * Agent 2 enriches from authorized seller directory; never show raw user id/email as name.
 */
export const COMPANY_SELLER_LABEL_SOURCE =
  "null_core_agent2_directory_enrichment" as const;

/**
 * Eligibility helper is VOLATILE (FOR UPDATE) after Integrity hotfix — cannot call from STABLE reader.
 * Reader inlines identical predicates for semantic parity.
 */
export const COMPANY_SELLER_ELIGIBILITY_PARITY =
  "inline_integrity_v2_hotfix_predicates_stable_reader" as const;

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

export type MoneyMinorByCurrency = Record<string, number>;

export type CompanySellerResultRow = {
  sellerMembershipId: string;
  sellerUserId: string | null;
  /** Always null from Core — Agent 2 directory enrichment only. */
  displayName: string | null;
  activeStatus: CompanySellerActiveStatus;
  /** True when row came from ledger events without current seller membership. */
  orphanMembership: boolean;
  /**
   * Historical confirmed unique orders in period (provider::provider_order_id).
   * Later refund/chargeback does NOT erase this count.
   */
  confirmedOrdersCount: number;
  confirmedInvoicesCount: number;
  confirmedSalesCount: number;
  /** Currently unblocked unique payables (Integrity V2 eligibility). */
  eligibleOrdersCount: number;
  eligibleInvoicesCount: number;
  eligibleSalesCount: number;
  /**
   * @deprecated V2 name — equals confirmedOrdersCount in V3.
   */
  verifiedOrdersCount: number;
  /** @deprecated V2 name — equals confirmedInvoicesCount. */
  verifiedInvoicesCount: number;
  /** @deprecated V2 name — equals confirmedSalesCount. */
  verifiedSalesCount: number;
  /**
   * Sum of payable net_eligible_minor for currently unblocked rows only.
   * No invented refund math — Agent 1 row values.
   */
  netEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionPendingMinorByCurrency: MoneyMinorByCurrency;
  commissionEarnedMinorByCurrency: MoneyMinorByCurrency;
  commissionEligibleMinorByCurrency: MoneyMinorByCurrency;
  commissionSettledMinorByCurrency: MoneyMinorByCurrency;
  /** Adjustment events in period (separate from confirmed sales). */
  refundChargebackCount: number;
  refundChargebackMinorByCurrency: MoneyMinorByCurrency;
  /**
   * Max conversion/settlement occurred_at (event time) for this seller in period.
   * Not ingest/update time; not generatedAt.
   */
  sourceOccurredAt: string | null;
  /** @deprecated alias of sourceOccurredAt */
  sourceUpdatedAt: string | null;
};

export type CompanySellerProgramTotals = {
  totalSellers: number;
  sellersWithActivity: number;
  orphanMembershipCount: number;
  confirmedOrdersCount: number;
  confirmedInvoicesCount: number;
  confirmedSalesCount: number;
  eligibleOrdersCount: number;
  eligibleInvoicesCount: number;
  eligibleSalesCount: number;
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
  /** Max sourceOccurredAt across sellers — event/settlement time, not generatedAt. */
  sourceFreshnessOccurredAt: string | null;
  /** @deprecated alias */
  sourceFreshnessAt: string | null;
};

export type CompanySellerResultsContract = {
  definition: typeof COMPANY_SELLER_RESULTS_DEFINITION;
  ok: boolean;
  reason?: string;
  availability: CompanySellerResultsAvailability;
  pageState: CompanySellerPageState;
  programId: string | null;
  programKey: "tenant_commercial";
  periodBound: typeof COMPANY_SELLER_RESULTS_PERIOD_BOUND;
  period: { startIso: string | null; endIso: string | null };
  pagination: {
    limit: number;
    offset: number;
    totalSellers: number;
  };
  programTotals: CompanySellerProgramTotals;
  rows: CompanySellerResultRow[];
  sellerLabelSource: typeof COMPANY_SELLER_LABEL_SOURCE;
  eligibilityParity: typeof COMPANY_SELLER_ELIGIBILITY_PARITY;
  generatedAt: string;
  moneyTransfer: false;
  notPersonalSellerOverview: true;
};

export type CompanySellerResultsEventInput = {
  id: string;
  seller_membership_id: string | null;
  provider: string;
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

/** Confirmed-sales dedupe key — distinct across providers/connections. */
export function economicSaleKey(provider: string, providerOrderId: string): string {
  return `${(provider || "").trim().toLowerCase()}::${(providerOrderId || "").trim()}`;
}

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

/** Half-open [start, end). */
export function inCompanySellerPeriod(
  iso: string,
  startIso: string | null,
  endIso: string | null,
): boolean {
  if (startIso && iso < startIso) return false;
  if (endIso && iso >= endIso) return false;
  return true;
}

function emptyRow(
  m: CompanySellerMembershipInput,
  orphan = false,
): CompanySellerResultRow {
  return {
    sellerMembershipId: m.membershipId,
    sellerUserId: m.sellerUserId,
    displayName: null,
    activeStatus: mapActiveStatus(m.status),
    orphanMembership: orphan,
    confirmedOrdersCount: 0,
    confirmedInvoicesCount: 0,
    confirmedSalesCount: 0,
    eligibleOrdersCount: 0,
    eligibleInvoicesCount: 0,
    eligibleSalesCount: 0,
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
    sourceOccurredAt: null,
    sourceUpdatedAt: null,
  };
}

function emptyTotals(totalSellers: number): CompanySellerProgramTotals {
  return {
    totalSellers,
    sellersWithActivity: 0,
    orphanMembershipCount: 0,
    confirmedOrdersCount: 0,
    confirmedInvoicesCount: 0,
    confirmedSalesCount: 0,
    eligibleOrdersCount: 0,
    eligibleInvoicesCount: 0,
    eligibleSalesCount: 0,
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
    sourceFreshnessOccurredAt: null,
    sourceFreshnessAt: null,
  };
}

function bumpSource(row: CompanySellerResultRow, iso: string): void {
  if (!row.sourceOccurredAt || iso > row.sourceOccurredAt) {
    row.sourceOccurredAt = iso;
    row.sourceUpdatedAt = iso;
  }
}

function rowHasActivity(r: CompanySellerResultRow): boolean {
  return (
    r.confirmedSalesCount > 0 ||
    r.refundChargebackCount > 0 ||
    Object.keys(r.commissionSettledMinorByCurrency).length > 0 ||
    Object.keys(r.commissionPendingMinorByCurrency).length > 0 ||
    Object.keys(r.commissionEarnedMinorByCurrency).length > 0
  );
}

/**
 * Integrity V2/hotfix: later blocking adj on same provider_order_id blocks settlement.
 * Order-scoped (not provider-scoped) — matches installed helper.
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

  const baseMeta = {
    periodBound: COMPANY_SELLER_RESULTS_PERIOD_BOUND,
    sellerLabelSource: COMPANY_SELLER_LABEL_SOURCE,
    eligibilityParity: COMPANY_SELLER_ELIGIBILITY_PARITY,
  } as const;

  if (!coreReady) {
    return {
      definition: COMPANY_SELLER_RESULTS_DEFINITION,
      ok: false,
      reason: "merchant_ledger_core_pending",
      availability: "unavailable",
      pageState: "page_empty",
      programId: input.programId,
      programKey: "tenant_commercial",
      ...baseMeta,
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
  for (const m of sellers) byId.set(m.membershipId, emptyRow(m, false));

  const periodEvents = input.events.filter((e) =>
    inCompanySellerPeriod(e.occurred_at, startIso, endIso),
  );

  // Surface orphan memberships that have period activity but are missing from directory.
  for (const e of periodEvents) {
    const mid = e.seller_membership_id;
    if (!mid || byId.has(mid)) continue;
    byId.set(
      mid,
      emptyRow(
        {
          membershipId: mid,
          sellerUserId: null,
          displayName: null,
          role: "seller",
          status: "other",
        },
        true,
      ),
    );
  }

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

    const commission = e.commission_minor ?? 0;
    const blocked = isPayableEventBlockedByAdjustment(e, input.events);

    if (PENDING_EARNING.has(e.status) && !blocked) {
      addMoney(row.commissionPendingMinorByCurrency, e.currency, commission);
    }
    if (e.status === "earned" && !blocked) {
      addMoney(row.commissionEarnedMinorByCurrency, e.currency, commission);
    }
    if (isSettlementEligibleEvent(e, input.events)) {
      addMoney(row.commissionEligibleMinorByCurrency, e.currency, commission);
      addMoney(row.netEligibleMinorByCurrency, e.currency, e.net_eligible_minor || 0);
    }
  }

  for (const row of byId.values()) {
    const mid = row.sellerMembershipId;
    const confirmedOrders = new Set<string>();
    const confirmedInvoices = new Set<string>();
    const eligibleOrders = new Set<string>();
    const eligibleInvoices = new Set<string>();
    for (const e of periodEvents) {
      if (e.seller_membership_id !== mid) continue;
      if (!PAYABLE_KINDS.has(e.event_kind)) continue;
      const key = economicSaleKey(e.provider, e.provider_order_id);
      if (e.event_kind === "order_paid") confirmedOrders.add(key);
      if (e.event_kind === "subscription_invoice_paid") confirmedInvoices.add(key);
      if (isPayableEventBlockedByAdjustment(e, input.events)) continue;
      if (e.event_kind === "order_paid") eligibleOrders.add(key);
      if (e.event_kind === "subscription_invoice_paid") eligibleInvoices.add(key);
    }
    row.confirmedOrdersCount = confirmedOrders.size;
    row.confirmedInvoicesCount = confirmedInvoices.size;
    row.confirmedSalesCount = confirmedOrders.size + confirmedInvoices.size;
    row.eligibleOrdersCount = eligibleOrders.size;
    row.eligibleInvoicesCount = eligibleInvoices.size;
    row.eligibleSalesCount = eligibleOrders.size + eligibleInvoices.size;
    row.verifiedOrdersCount = row.confirmedOrdersCount;
    row.verifiedInvoicesCount = row.confirmedInvoicesCount;
    row.verifiedSalesCount = row.confirmedSalesCount;
  }

  for (const s of input.settlements) {
    const mid = s.seller_membership_id;
    if (!mid || !byId.has(mid)) continue;
    const ts = s.confirmed_at || s.created_at;
    if (!inCompanySellerPeriod(ts, startIso, endIso)) continue;
    const row = byId.get(mid)!;
    bumpSource(row, ts);
    if (s.status === "paid" || s.status === "confirmed") {
      addMoney(row.commissionSettledMinorByCurrency, s.currency, s.amount_minor || 0);
    }
  }

  const allRows = [...byId.values()].sort((a, b) =>
    a.sellerMembershipId.localeCompare(b.sellerMembershipId),
  );

  const programTotals = emptyTotals(allRows.length);
  for (const r of allRows) {
    if (r.orphanMembership) programTotals.orphanMembershipCount += 1;
    if (rowHasActivity(r)) programTotals.sellersWithActivity += 1;
    programTotals.confirmedOrdersCount += r.confirmedOrdersCount;
    programTotals.confirmedInvoicesCount += r.confirmedInvoicesCount;
    programTotals.confirmedSalesCount += r.confirmedSalesCount;
    programTotals.eligibleOrdersCount += r.eligibleOrdersCount;
    programTotals.eligibleInvoicesCount += r.eligibleInvoicesCount;
    programTotals.eligibleSalesCount += r.eligibleSalesCount;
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
      r.sourceOccurredAt &&
      (!programTotals.sourceFreshnessOccurredAt ||
        r.sourceOccurredAt > programTotals.sourceFreshnessOccurredAt)
    ) {
      programTotals.sourceFreshnessOccurredAt = r.sourceOccurredAt;
      programTotals.sourceFreshnessAt = r.sourceOccurredAt;
    }
  }

  const page = allRows.slice(offset, offset + limit);
  const availability: CompanySellerResultsAvailability =
    allRows.length === 0 || programTotals.sellersWithActivity === 0
      ? "empty_verified"
      : "populated";

  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: true,
    availability,
    pageState: page.length === 0 ? "page_empty" : "has_rows",
    programId: input.programId,
    programKey: "tenant_commercial",
    ...baseMeta,
    period: { startIso, endIso },
    pagination: {
      limit,
      offset,
      totalSellers: allRows.length,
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
    periodBound: COMPANY_SELLER_RESULTS_PERIOD_BOUND,
    period: { startIso: null, endIso: null },
    pagination: { limit: 0, offset: 0, totalSellers: 0 },
    programTotals: emptyTotals(0),
    rows: [],
    sellerLabelSource: COMPANY_SELLER_LABEL_SOURCE,
    eligibilityParity: COMPANY_SELLER_ELIGIBILITY_PARITY,
    generatedAt,
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}

export const COMPANY_SELLER_RESULTS_DEFINITION_V1_ALIAS =
  "merchant_company_seller_results_v1" as const;
export const COMPANY_SELLER_RESULTS_DEFINITION_V2_ALIAS =
  "merchant_company_seller_results_v2" as const;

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
    const confirmedOrders = asInt(
      r.confirmed_orders_count ?? r.verified_orders_count,
    );
    const confirmedInvoices = asInt(
      r.confirmed_invoices_count ?? r.verified_invoices_count,
    );
    const confirmedSales = asInt(
      r.confirmed_sales_count ?? r.verified_sales_count,
      confirmedOrders + confirmedInvoices,
    );
    const eligibleOrders = asInt(r.eligible_orders_count);
    const eligibleInvoices = asInt(r.eligible_invoices_count);
    const sourceOccurred = asIso(
      r.source_occurred_at ?? r.source_updated_at,
    );
    return {
      sellerMembershipId: String(r.seller_membership_id ?? ""),
      sellerUserId:
        typeof r.seller_user_id === "string" ? r.seller_user_id : null,
      displayName: null,
      activeStatus,
      orphanMembership: Boolean(r.orphan_membership),
      confirmedOrdersCount: confirmedOrders,
      confirmedInvoicesCount: confirmedInvoices,
      confirmedSalesCount: confirmedSales,
      eligibleOrdersCount: eligibleOrders,
      eligibleInvoicesCount: eligibleInvoices,
      eligibleSalesCount: asInt(
        r.eligible_sales_count,
        eligibleOrders + eligibleInvoices,
      ),
      verifiedOrdersCount: confirmedOrders,
      verifiedInvoicesCount: confirmedInvoices,
      verifiedSalesCount: confirmedSales,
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
      sourceOccurredAt: sourceOccurred,
      sourceUpdatedAt: sourceOccurred,
    };
  });

  const freshness = asIso(
    totalsRaw.source_freshness_occurred_at ?? totalsRaw.source_freshness_at,
  );

  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: true,
    availability,
    pageState,
    programId: typeof bag.program_id === "string" ? bag.program_id : null,
    programKey: "tenant_commercial",
    periodBound: COMPANY_SELLER_RESULTS_PERIOD_BOUND,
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
      orphanMembershipCount: asInt(totalsRaw.orphan_membership_count),
      confirmedOrdersCount: asInt(
        totalsRaw.confirmed_orders_count ?? totalsRaw.verified_orders_count,
      ),
      confirmedInvoicesCount: asInt(
        totalsRaw.confirmed_invoices_count ?? totalsRaw.verified_invoices_count,
      ),
      confirmedSalesCount: asInt(
        totalsRaw.confirmed_sales_count ?? totalsRaw.verified_sales_count,
      ),
      eligibleOrdersCount: asInt(totalsRaw.eligible_orders_count),
      eligibleInvoicesCount: asInt(totalsRaw.eligible_invoices_count),
      eligibleSalesCount: asInt(totalsRaw.eligible_sales_count),
      verifiedOrdersCount: asInt(
        totalsRaw.confirmed_orders_count ?? totalsRaw.verified_orders_count,
      ),
      verifiedInvoicesCount: asInt(
        totalsRaw.confirmed_invoices_count ?? totalsRaw.verified_invoices_count,
      ),
      verifiedSalesCount: asInt(
        totalsRaw.confirmed_sales_count ?? totalsRaw.verified_sales_count,
      ),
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
      sourceFreshnessOccurredAt: freshness,
      sourceFreshnessAt: freshness,
    },
    rows,
    sellerLabelSource: COMPANY_SELLER_LABEL_SOURCE,
    eligibilityParity: COMPANY_SELLER_ELIGIBILITY_PARITY,
    generatedAt: asIso(bag.generated_at) ?? new Date().toISOString(),
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}
