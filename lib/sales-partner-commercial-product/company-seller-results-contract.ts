/**
 * Company-level seller results — Core read contract for Agent 2 (#802 dependency).
 * Distinct from personal `merchant_seller_overview_v1` (auth.uid seller only).
 * Reuses merchant conversion / ledger / settlement semantics — no parallel economy.
 * Growth Partners / CSP one-time commission is out of scope.
 */

import { MERCHANT_SETTLEMENT_ELIGIBILITY } from "./merchant-ledger-contracts";
import { MERCHANT_LEDGER_CORE_READY } from "./merchant-ledger-status";

export const COMPANY_SELLER_RESULTS_DEFINITION =
  "merchant_company_seller_results_v1" as const;

export const COMPANY_SELLER_RESULTS_RPC =
  "list_sales_partner_merchant_company_seller_results" as const;

export const COMPANY_SELLER_RESULTS_SQL_CANDIDATE =
  "supabase/migrations/candidates/20261205013000_sales_partner_merchant_company_seller_results_v1.sql" as const;

/** Verified zero ≠ unavailable ≠ empty of sellers with no activity. */
export type CompanySellerResultsAvailability =
  | "populated"
  | "empty_verified"
  | "unavailable";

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
  /** Confirmed payable conversion events in period (order_paid / subscription_invoice_paid). */
  verifiedSalesCount: number;
  verifiedOrdersCount: number;
  netRevenueMinorByCurrency: MoneyMinorByCurrency;
  commissionPendingMinorByCurrency: MoneyMinorByCurrency;
  commissionEarnedMinorByCurrency: MoneyMinorByCurrency;
  /** Earned and not reserved/paid_locked — settlement-eligible under existing rules. */
  commissionEligibleMinorByCurrency: MoneyMinorByCurrency;
  /** Settled via settlement status paid/confirmed or paid_locked lines. */
  commissionSettledMinorByCurrency: MoneyMinorByCurrency;
  refundChargebackCount: number;
  refundChargebackMinorByCurrency: MoneyMinorByCurrency;
  /** Latest conversion/settlement timestamp contributing to this row. */
  sourceUpdatedAt: string | null;
};

export type CompanySellerResultsContract = {
  definition: typeof COMPANY_SELLER_RESULTS_DEFINITION;
  ok: boolean;
  reason?: string;
  availability: CompanySellerResultsAvailability;
  programId: string | null;
  programKey: "tenant_commercial";
  period: { startIso: string | null; endIso: string | null };
  pagination: {
    limit: number;
    offset: number;
    totalSellers: number;
  };
  rows: CompanySellerResultRow[];
  /** Server generation time — not fabricated KPIs. */
  generatedAt: string;
  moneyTransfer: false;
  /** Personal seller overview must not be used as this aggregate. */
  notPersonalSellerOverview: true;
};

export type CompanySellerResultsEventInput = {
  id: string;
  seller_membership_id: string | null;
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

function emptyRow(
  m: CompanySellerMembershipInput,
): CompanySellerResultRow {
  return {
    sellerMembershipId: m.membershipId,
    sellerUserId: m.sellerUserId,
    displayName: m.displayName,
    activeStatus: mapActiveStatus(m.status),
    verifiedSalesCount: 0,
    verifiedOrdersCount: 0,
    netRevenueMinorByCurrency: {},
    commissionPendingMinorByCurrency: {},
    commissionEarnedMinorByCurrency: {},
    commissionEligibleMinorByCurrency: {},
    commissionSettledMinorByCurrency: {},
    refundChargebackCount: 0,
    refundChargebackMinorByCurrency: {},
    sourceUpdatedAt: null,
  };
}

function bumpSource(row: CompanySellerResultRow, iso: string): void {
  if (!row.sourceUpdatedAt || iso > row.sourceUpdatedAt) {
    row.sourceUpdatedAt = iso;
  }
}

/**
 * Pure aggregation for tests and APP mapping after Core returns memberships + ledger slices.
 * Does not invent sellers; membership directory is authoritative for the row set.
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
      programId: input.programId,
      programKey: "tenant_commercial",
      period: { startIso, endIso },
      pagination: { limit, offset, totalSellers: 0 },
      rows: [],
      generatedAt,
      moneyTransfer: false,
      notPersonalSellerOverview: true,
    };
  }

  const sellers = input.memberships.filter((m) => m.role === "seller");
  const byId = new Map<string, CompanySellerResultRow>();
  for (const m of sellers) {
    byId.set(m.membershipId, emptyRow(m));
  }

  for (const e of input.events) {
    const mid = e.seller_membership_id;
    if (!mid || !byId.has(mid)) continue;
    if (!inPeriod(e.occurred_at, startIso, endIso)) continue;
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

    row.verifiedSalesCount += 1;
    row.verifiedOrdersCount += 1;
    addMoney(row.netRevenueMinorByCurrency, e.currency, e.net_eligible_minor || 0);

    const commission = e.commission_minor ?? 0;
    if (PENDING_EARNING.has(e.status)) {
      addMoney(row.commissionPendingMinorByCurrency, e.currency, commission);
    }
    if (e.status === "earned") {
      addMoney(row.commissionEarnedMinorByCurrency, e.currency, commission);
      if (!e.actively_reserved) {
        addMoney(row.commissionEligibleMinorByCurrency, e.currency, commission);
      }
    }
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
  const page = allRows.slice(offset, offset + limit);
  const hasActivity = allRows.some(
    (r) =>
      r.verifiedSalesCount > 0 ||
      r.refundChargebackCount > 0 ||
      Object.keys(r.commissionSettledMinorByCurrency).length > 0,
  );

  return {
    definition: COMPANY_SELLER_RESULTS_DEFINITION,
    ok: true,
    availability:
      sellers.length === 0 || !hasActivity ? "empty_verified" : "populated",
    programId: input.programId,
    programKey: "tenant_commercial",
    period: { startIso, endIso },
    pagination: {
      limit,
      offset,
      totalSellers: sellers.length,
    },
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
    programId: null,
    programKey: "tenant_commercial",
    period: { startIso: null, endIso: null },
    pagination: { limit: 0, offset: 0, totalSellers: 0 },
    rows: [],
    generatedAt,
    moneyTransfer: false,
    notPersonalSellerOverview: true,
  };
}
