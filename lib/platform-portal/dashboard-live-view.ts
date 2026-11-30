/**
 * Daily Platform dashboard counts.
 * A zero is shown only when the payload contains a real non-negative number.
 * Missing, null, and non-numeric values stay unavailable — never a fallback zero.
 */

export type LiveCount =
  | { state: "value"; value: number }
  | { state: "unavailable" };

export type PlatformDashboardLiveView = {
  checkedAt: string | null;
  organizationsTotal: LiveCount;
  organizationsAttention: LiveCount;
  activeAgreements: LiveCount;
  pastDue: LiveCount;
  trialing: LiveCount;
  healthyRatioPct: LiveCount;
  skillsPending: LiveCount;
  skillsPublished: LiveCount;
  supportOpen: LiveCount;
  supportWaiting: LiveCount;
  supportResolved: LiveCount;
  /** Inbox counts RPC has no critical total. */
  supportCritical: LiveCount;
  todaysSalesCount: LiveCount;
  todaysSalesGross: LiveCount;
  todaysSalesCurrency: string | null;
  todaysNewCustomers: LiveCount;
  rolling24hSalesCount: LiveCount;
  rolling24hSalesGross: LiveCount;
  rolling24hSalesCurrency: string | null;
  rolling24hNewCustomers: LiveCount;
  rolling24hWindowStart: string | null;
  rolling24hWindowEnd: string | null;
  dayStart: string | null;
  dayEnd: string | null;
  salesRefreshedAt: string | null;
  recentSales: Array<{
    providerEventId: string;
    organizationId: string | null;
    amountMajor: number | null;
    currency: string | null;
    paidAt: string;
    productKey: string | null;
    paymentStatus: string;
    provider: string;
  }>;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function readNonNegativeCount(value: unknown): LiveCount {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return { state: "unavailable" };
  }
  return { state: "value", value: Math.trunc(value) };
}

function readCheckedAt(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) return null;
  return trimmed;
}

/** Healthy share of customer organizations. Unavailable when the denominator is 0 or missing. */
export function healthyOrganizationRatio(
  total: LiveCount,
  attention: LiveCount,
): LiveCount {
  if (total.state !== "value" || attention.state !== "value") {
    return { state: "unavailable" };
  }
  if (total.value === 0 || attention.value > total.value) {
    return { state: "unavailable" };
  }
  const pct = Math.round((1000 * (total.value - attention.value)) / total.value) / 10;
  return { state: "value", value: pct };
}

function readSupportInbox(raw: Record<string, unknown>): {
  open: LiveCount;
  waiting: LiveCount;
  resolved: LiveCount;
} {
  const inbox = asRecord(raw.support_inbox);
  if (!inbox || inbox.state !== "value") {
    return {
      open: { state: "unavailable" },
      waiting: { state: "unavailable" },
      resolved: { state: "unavailable" },
    };
  }
  return {
    open: readNonNegativeCount(inbox.open),
    waiting: readNonNegativeCount(inbox.waiting),
    resolved: readNonNegativeCount(inbox.resolved_or_closed),
  };
}

export function toPlatformDashboardLiveView(raw: unknown): PlatformDashboardLiveView {
  const row = asRecord(raw) ?? {};
  const payment = asRecord(row.payment_status_summary) ?? {};
  const success = asRecord(row.customer_success_indicators) ?? {};
  const skills = asRecord(row.marketplace_moderation) ?? {};
  const organizationsTotal = readNonNegativeCount(success.organizations_total);
  const organizationsAttention = readNonNegativeCount(row.organizations_requiring_attention);
  const support = readSupportInbox(row);
  const daily = asRecord(row.daily_commerce) ?? {};
  const rolling = asRecord(daily.rolling_24h) ?? {};
  const recentSales = readRecentSales(daily.recent_sales);

  return {
    checkedAt: readCheckedAt(row.checked_at),
    organizationsTotal,
    organizationsAttention,
    activeAgreements: readNonNegativeCount(row.active_subscriptions),
    pastDue: readNonNegativeCount(payment.past_due),
    trialing: readNonNegativeCount(payment.trialing),
    healthyRatioPct: healthyOrganizationRatio(organizationsTotal, organizationsAttention),
    skillsPending: readNonNegativeCount(skills.pending_review),
    skillsPublished: readNonNegativeCount(skills.published),
    supportOpen: support.open,
    supportWaiting: support.waiting,
    supportResolved: support.resolved,
    supportCritical: { state: "unavailable" },
    todaysSalesCount: readLiveCountObject(daily.todays_sales_count),
    todaysSalesGross: readLiveCountObject(daily.todays_sales_gross),
    todaysSalesCurrency:
      typeof daily.todays_sales_currency === "string" ? daily.todays_sales_currency : null,
    todaysNewCustomers: readLiveCountObject(daily.todays_new_customers),
    rolling24hSalesCount: readLiveCountObject(rolling.sales_count),
    rolling24hSalesGross: readLiveCountObject(rolling.sales_gross),
    rolling24hSalesCurrency:
      typeof rolling.sales_currency === "string" ? rolling.sales_currency : null,
    rolling24hNewCustomers: readLiveCountObject(rolling.new_customers),
    rolling24hWindowStart:
      typeof rolling.window_start === "string" ? rolling.window_start : null,
    rolling24hWindowEnd: typeof rolling.window_end === "string" ? rolling.window_end : null,
    dayStart: typeof daily.day_start === "string" ? daily.day_start : null,
    dayEnd: typeof daily.day_end === "string" ? daily.day_end : null,
    salesRefreshedAt:
      typeof daily.refreshed_at === "string"
        ? daily.refreshed_at
        : readCheckedAt(row.checked_at),
    recentSales,
  };
}

function readRecentSales(value: unknown): PlatformDashboardLiveView["recentSales"] {
  if (!Array.isArray(value)) return [];
  const out: PlatformDashboardLiveView["recentSales"] = [];
  for (const item of value) {
    const row = asRecord(item);
    if (!row) continue;
    const providerEventId =
      typeof row.provider_event_id === "string" ? row.provider_event_id.trim() : "";
    const paidAt = typeof row.paid_at === "string" ? row.paid_at.trim() : "";
    if (!providerEventId.startsWith("evt_") || !paidAt || Number.isNaN(Date.parse(paidAt))) {
      continue;
    }
    out.push({
      providerEventId,
      organizationId: typeof row.organization_id === "string" ? row.organization_id : null,
      amountMajor:
        typeof row.amount_major === "number" && Number.isFinite(row.amount_major)
          ? row.amount_major
          : null,
      currency: typeof row.currency === "string" ? row.currency : null,
      paidAt,
      productKey: typeof row.product_key === "string" ? row.product_key : null,
      paymentStatus:
        typeof row.payment_status === "string" && row.payment_status.trim()
          ? row.payment_status
          : "paid",
      provider:
        typeof row.provider === "string" && row.provider.trim() ? row.provider : "stripe",
    });
  }
  return out;
}

function readLiveCountObject(value: unknown): LiveCount {
  const row = asRecord(value);
  if (!row) return { state: "unavailable" };
  if (row.state === "unavailable") return { state: "unavailable" };
  if (row.state === "value") return readNonNegativeCount(row.value);
  return readNonNegativeCount(value);
}
