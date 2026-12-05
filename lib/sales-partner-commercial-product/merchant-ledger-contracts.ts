/**
 * Authoritative merchant ledger contracts for APP + Agent 2 Activity/Results.
 * Distinct from Growth Partners / CSP settlement surfaces.
 * Core RPCs (candidates/20261204230000_…): apply only after owner YES.
 */

export const MERCHANT_LEDGER_RPC = {
  listConversionEvents: "list_sales_partner_merchant_conversion_events",
  listCommissionLedger: "list_sales_partner_merchant_commission_ledger",
  listSettlements: "list_sales_partner_merchant_settlements",
  listSellerOverview: "list_sales_partner_merchant_seller_overview",
  /** Company aggregate — not personal seller overview. Candidate until YES-applied. */
  listCompanySellerResults: "list_sales_partner_merchant_company_seller_results",
  createSettlement: "create_sales_partner_merchant_settlement",
  transitionSettlement: "transition_sales_partner_merchant_settlement",
} as const;

export type MerchantLedgerRpcName =
  (typeof MERCHANT_LEDGER_RPC)[keyof typeof MERCHANT_LEDGER_RPC];

export type MerchantConversionListRow = {
  id: string;
  provider: string;
  provider_event_id: string;
  provider_order_id: string;
  event_kind: string;
  currency: string;
  net_eligible_minor: number;
  commission_minor: number | null;
  status: string;
  sales_link_token: string | null;
  seller_membership_id: string | null;
  occurred_at: string;
  created_at: string;
};

export type MerchantCommissionLedgerRow = {
  id: string;
  conversion_event_id: string;
  provider_order_id: string;
  currency: string;
  net_eligible_minor: number;
  commission_minor: number;
  payment_status: string;
  earning_status: string;
  seller_membership_id: string | null;
  occurred_at: string;
  rule_snapshot: unknown;
};

export type MerchantSettlementListRow = {
  id: string;
  seller_membership_id: string | null;
  currency: string;
  amount_minor: number;
  status: string;
  external_reference: string | null;
  notes: string | null;
  created_at: string;
  confirmed_at: string | null;
  line_count: number;
};

/** Agent 2 Activity tab — map Core conversion rows (no parallel store). */
export type Agent2ActivityFeedItem = {
  kind: "merchant_conversion" | "merchant_settlement_status";
  entityId: string;
  occurredAt: string;
  titleKey: string;
  href: string;
  amountMinor: number | null;
  currency: string | null;
};

/** Agent 2 Results tab — aggregates from commission ledger + settlements. */
export type Agent2ResultsSummary = {
  definition: "merchant_commission_results_v1";
  earnedCommissionMinorByCurrency: Record<string, number>;
  paidSettlementMinorByCurrency: Record<string, number>;
  pendingQualificationCount: number;
  readySettlementCount: number;
};

export function mapConversionEventsToActivity(
  rows: MerchantConversionListRow[],
): Agent2ActivityFeedItem[] {
  return rows.map((r) => ({
    kind: "merchant_conversion" as const,
    entityId: r.id,
    occurredAt: r.occurred_at,
    titleKey: `merchant.conversion.${r.event_kind}`,
    href: `/app/sales-partner/sales?tab=sales&event=${encodeURIComponent(r.id)}`,
    amountMinor: r.net_eligible_minor,
    currency: r.currency,
  }));
}

export function mapSettlementRowsToActivity(
  rows: MerchantSettlementListRow[],
): Agent2ActivityFeedItem[] {
  return rows.map((r) => ({
    kind: "merchant_settlement_status" as const,
    entityId: r.id,
    occurredAt: r.confirmed_at ?? r.created_at,
    titleKey: `merchant.settlement.${r.status}`,
    href: `/app/sales-partner/sales?tab=settlements&settlement=${encodeURIComponent(r.id)}`,
    amountMinor: r.amount_minor,
    currency: r.currency,
  }));
}

/** Monthly series from Core conversion events — never demo fixtures. */
export function buildMonthlySeriesFromConversions(
  rows: MerchantConversionListRow[],
): Array<{
  month: string;
  revenueMinor: number;
  commissionMinor: number;
  currency: string;
}> {
  const buckets = new Map<
    string,
    { revenueMinor: number; commissionMinor: number; currency: string }
  >();
  for (const row of rows) {
    if (!/^[A-Z]{3}$/.test(row.currency || "")) continue;
    const occurred = Date.parse(row.occurred_at);
    if (Number.isNaN(occurred)) continue;
    const d = new Date(occurred);
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const key = `${month}:${row.currency}`;
    const cur = buckets.get(key) ?? {
      revenueMinor: 0,
      commissionMinor: 0,
      currency: row.currency,
    };
    cur.revenueMinor += row.net_eligible_minor || 0;
    cur.commissionMinor += row.commission_minor || 0;
    buckets.set(key, cur);
  }
  return [...buckets.entries()]
    .map(([key, v]) => ({
      month: key.split(":")[0]!,
      revenueMinor: v.revenueMinor,
      commissionMinor: v.commissionMinor,
      currency: v.currency,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function buildAgent2ResultsSummary(
  ledger: MerchantCommissionLedgerRow[],
  settlements: MerchantSettlementListRow[],
): Agent2ResultsSummary {
  const earned: Record<string, number> = {};
  let pendingQualificationCount = 0;
  for (const row of ledger) {
    const cur = row.currency || "XXX";
    earned[cur] = (earned[cur] ?? 0) + (row.commission_minor || 0);
    if (
      row.earning_status === "registered" ||
      row.earning_status === "pending_qualification" ||
      row.earning_status === "awaiting_qualification"
    ) {
      pendingQualificationCount += 1;
    }
  }
  const paid: Record<string, number> = {};
  let readySettlementCount = 0;
  for (const s of settlements) {
    const cur = s.currency || "XXX";
    if (s.status === "paid" || s.status === "confirmed") {
      paid[cur] = (paid[cur] ?? 0) + (s.amount_minor || 0);
    }
    if (s.status === "ready" || s.status === "recorded") {
      readySettlementCount += 1;
    }
  }
  return {
    definition: "merchant_commission_results_v1",
    earnedCommissionMinorByCurrency: earned,
    paidSettlementMinorByCurrency: paid,
    pendingQualificationCount,
    readySettlementCount,
  };
}

export const MERCHANT_SETTLEMENT_TRANSITIONS = {
  fromReady: ["in_progress", "void"],
  fromInProgress: ["approved_for_payout", "on_hold", "missing_payout_info", "void"],
  fromApproved: ["paid", "payout_exception", "on_hold"],
  fromHold: ["in_progress", "approved_for_payout"],
} as const;

/** Manual payout documentation only — never implies Aipify bank transfer. */
export const MERCHANT_SETTLEMENT_MONEY_TRANSFER = false as const;

/** Settlement line may enter create only when all of these hold in Core. */
export const MERCHANT_SETTLEMENT_ELIGIBILITY = {
  requiredEarningStatus: "earned",
  payableEventKinds: ["order_paid", "subscription_invoice_paid"] as const,
  blockingAdjustmentKinds: [
    "order_refunded",
    "order_partial_refund",
    "order_cancelled",
    "chargeback",
  ] as const,
  activeLineStatuses: ["reserved", "paid_locked"] as const,
  releasedLineStatus: "released",
  moneyTransfer: false,
} as const;

export const MERCHANT_SETTLEMENT_SQL_CANDIDATE_V2 =
  "supabase/migrations/candidates/20261204234500_sales_partner_merchant_ledger_settlements_integrity_v2.sql" as const;
