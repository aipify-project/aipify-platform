import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { isCspPartnerPortalStatusAllowed } from "@/lib/certified-sales-partner/partner-access";
import { parsePartnerOverview } from "@/lib/certified-sales-partner/partner-overview";
import type { WorkspacePartnerSummary } from "./types";

const SALES_PARTNER_APP_HREF = FOUNDATION_NAV_BINDINGS.salesPartnerOverview;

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

const PENDING_SALE_STATUSES = new Set([
  "registered_awaiting_second_payment",
  "pending_possible",
]);
const EARNED_SALE_STATUSES = new Set([
  "earned",
  "approved_for_payout",
  "queued_for_payout",
  "paid",
]);
const PAYABLE_SALE_STATUSES = new Set(["approved_for_payout", "queued_for_payout"]);

function saleCurrency(row: Record<string, unknown>): string | null {
  const raw = row.snapshot_currency ?? row.snapshotCurrency;
  return typeof raw === "string" && /^[A-Z]{3}$/.test(raw.trim()) ? raw.trim() : null;
}

/**
 * Live `csp_list_qualified_sales` returns sale rows without stats.
 * Sum snapshot amounts by Core status. Mixed currency or a missing amount
 * leaves the money figures unverified instead of inventing a total.
 */
function deriveCommissionFromSaleRows(salesRows: unknown[]): {
  pendingCommission: number | null;
  earnedCommission: number | null;
  payableCommission: number | null;
  currency: string | null;
} {
  if (salesRows.length === 0) {
    return {
      pendingCommission: 0,
      earnedCommission: 0,
      payableCommission: 0,
      currency: null,
    };
  }

  let pending = 0;
  let earned = 0;
  let payable = 0;
  let currency: string | null = null;

  for (const item of salesRows) {
    const row = asRecord(item);
    if (!row) {
      return {
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      };
    }
    const status = typeof row.status === "string" ? row.status.trim() : "";
    const amount = finiteNumber(row.snapshot_amount ?? row.snapshotAmount);
    const rowCurrency = saleCurrency(row);
    if (!status || amount == null || rowCurrency == null) {
      return {
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      };
    }
    if (currency && currency !== rowCurrency) {
      return {
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      };
    }
    currency = rowCurrency;
    if (PENDING_SALE_STATUSES.has(status)) pending += amount;
    if (EARNED_SALE_STATUSES.has(status)) earned += amount;
    if (PAYABLE_SALE_STATUSES.has(status)) payable += amount;
  }

  return {
    pendingCommission: pending,
    earnedCommission: earned,
    payableCommission: payable,
    currency,
  };
}

/**
 * Present existing Core partner economy figures — never recompute commission rules in APP.
 * Fail-closed when partner identity is missing or Core economy payload is unavailable.
 */
export function buildWorkspacePartnerSummary(input: {
  authorized: boolean | null;
  overviewPayload?: unknown;
  economyPayload?: unknown;
  economyError?: string | null;
}): WorkspacePartnerSummary {
  if (input.authorized === false) {
    return {
      availability: "not_authorized",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      },
      partnerHref: null,
      lastUpdatedAt: null,
      messageKey: "not_authorized",
    };
  }

  if (input.authorized !== true) {
    return {
      availability: "unavailable",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      },
      partnerHref: null,
      lastUpdatedAt: null,
      messageKey: "unavailable",
    };
  }

  const overview = parsePartnerOverview(input.overviewPayload);
  if (
    overview.partnerStatus &&
    !isCspPartnerPortalStatusAllowed(overview.partnerStatus)
  ) {
    return {
      availability: "not_authorized",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      },
      partnerHref: null,
      lastUpdatedAt: null,
      messageKey: "not_authorized",
    };
  }

  if (input.economyError || input.economyPayload == null) {
    return {
      availability: "unavailable",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency: null,
      },
      partnerHref: SALES_PARTNER_APP_HREF,
      lastUpdatedAt: null,
      messageKey: input.economyError ? "error" : "unavailable",
    };
  }

  const root = asRecord(input.economyPayload) ?? {};
  const stats = asRecord(root.stats) ?? asRecord(root.summary) ?? root;
  const salesRows = Array.isArray(input.economyPayload)
    ? input.economyPayload
    : Array.isArray(root.sales)
      ? root.sales
      : null;
  const registeredSales =
    finiteNumber(stats.registered_sales) ??
    (salesRows ? salesRows.length : null);
  const derived = salesRows ? deriveCommissionFromSaleRows(salesRows) : null;
  const pendingCommission =
    finiteNumber(stats.pending_commissions) ?? derived?.pendingCommission ?? null;
  const earnedCommission =
    finiteNumber(stats.earned_commissions) ?? derived?.earnedCommission ?? null;
  const payableCommission =
    finiteNumber(stats.payable_commissions) ?? derived?.payableCommission ?? null;
  const statsCurrency =
    typeof stats.currency === "string" && /^[A-Z]{3}$/.test(stats.currency.trim())
      ? stats.currency.trim()
      : null;
  const currency = statsCurrency ?? derived?.currency ?? null;

  const hasAnyFigure =
    registeredSales != null ||
    pendingCommission != null ||
    earnedCommission != null ||
    payableCommission != null;

  if (!hasAnyFigure) {
    return {
      availability: "unavailable",
      kpis: {
        registeredSales: null,
        pendingCommission: null,
        earnedCommission: null,
        payableCommission: null,
        currency,
      },
      partnerHref: SALES_PARTNER_APP_HREF,
      lastUpdatedAt: null,
      messageKey: "unavailable",
    };
  }

  return {
    availability: "authorized",
    kpis: {
      registeredSales,
      pendingCommission,
      earnedCommission,
      payableCommission,
      currency,
    },
    partnerHref: SALES_PARTNER_APP_HREF,
    lastUpdatedAt:
      typeof root.generated_at === "string"
        ? root.generated_at
        : typeof stats.updated_at === "string"
          ? stats.updated_at
          : null,
  };
}
