/**
 * Seller campaign statistics from existing Core sources.
 *
 * Clicks are `csp_attribution_events.event_type = click` — the same measured events the
 * current sales-link list already counts. They are not unique people.
 * Registrations are attributed registrations. Paid sales require a confirmed paid period.
 * Earned commission comes from ledger `earned` rows and stays split by currency.
 * Campaign attribution here is analysis only; it does not create a commission right.
 */

import { summarizeLedgerEarned } from "./seller-profile-view";

export const CSP_CAMPAIGN_STATS_EVENT_LIMIT = 20000;
export const CSP_CAMPAIGN_STATS_ROW_LIMIT = 500;

export type CampaignMeasuredCount = number | null;

export type CampaignConversion = {
  numerator: CampaignMeasuredCount;
  denominator: CampaignMeasuredCount;
  /** Percent 0–100, or null when the rate is not calculable. */
  rate: number | null;
  calculable: boolean;
};

export type CampaignLinkStats = {
  linkId: string;
  code: string | null;
  channel: string | null;
  productKey: string | null;
  active: boolean;
  clicks: CampaignMeasuredCount;
  registrations: CampaignMeasuredCount;
  paidSales: CampaignMeasuredCount;
};

export type CampaignOverviewStats = {
  clickDefinition: "csp_attribution_events.click";
  clicks: CampaignMeasuredCount;
  registrations: CampaignMeasuredCount;
  paidSales: CampaignMeasuredCount;
  registeredSales: CampaignMeasuredCount;
  earnedCommissionByCurrency: Record<string, number> | null;
  registrationConversion: CampaignConversion;
  paidConversion: CampaignConversion;
  links: CampaignLinkStats[];
};

export function campaignConversion(
  numerator: CampaignMeasuredCount,
  denominator: CampaignMeasuredCount,
): CampaignConversion {
  if (numerator == null || denominator == null) {
    return { numerator, denominator, rate: null, calculable: false };
  }
  if (denominator === 0) {
    return { numerator, denominator, rate: null, calculable: false };
  }
  return {
    numerator,
    denominator,
    rate: Math.round((numerator / denominator) * 10000) / 100,
    calculable: true,
  };
}

type QueryResult = { data: unknown; error: unknown };

type CampaignStatsQuery = PromiseLike<QueryResult> & {
  select: (columns: string) => CampaignStatsQuery;
  eq: (column: string, value: string) => CampaignStatsQuery;
  in: (column: string, values: string[]) => CampaignStatsQuery;
  limit: (count: number) => CampaignStatsQuery;
};

export type CampaignStatsClient = {
  from: (table: string) => CampaignStatsQuery;
};

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

async function readRows(query: CampaignStatsQuery): Promise<Array<Record<string, unknown>> | null> {
  try {
    const { data, error } = await query;
    if (error || data == null) return null;
    if (!Array.isArray(data)) return null;
    return data.map(rec);
  } catch {
    return null;
  }
}

function countByLink(
  rows: Array<Record<string, unknown>>,
  linkKey: string,
  predicate: (row: Record<string, unknown>) => boolean,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!predicate(row)) continue;
    const linkId = str(row[linkKey]);
    if (!linkId) continue;
    counts.set(linkId, (counts.get(linkId) ?? 0) + 1);
  }
  return counts;
}

export async function loadOwnCampaignStats(
  client: CampaignStatsClient,
  partnerId: string,
): Promise<CampaignOverviewStats | null> {
  if (!partnerId.trim()) return null;

  const links = await readRows(
    client
      .from("csp_attribution_links")
      .select("id, partner_id, code, channel_origin, product_id, active")
      .eq("partner_id", partnerId)
      .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
  );
  // product_id is absent until the protected product-scope SQL is applied.
  const linkRows =
    links ??
    (await readRows(
      client
        .from("csp_attribution_links")
        .select("id, partner_id, code, channel_origin, active")
        .eq("partner_id", partnerId)
        .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
    ));
  if (!linkRows) return null;
  if (linkRows.length >= CSP_CAMPAIGN_STATS_ROW_LIMIT) return null;

  const ownLinks = linkRows.filter((row) => str(row.partner_id) === partnerId);
  const linkIds = ownLinks.map((row) => str(row.id)).filter((id): id is string => Boolean(id));

  const productIds = [
    ...new Set(ownLinks.map((row) => str(row.product_id)).filter((id): id is string => Boolean(id))),
  ];
  const productKeys = new Map<string, string>();
  if (productIds.length > 0) {
    const products = await readRows(
      client.from("csp_sales_products").select("id, product_key").in("id", productIds).limit(productIds.length),
    );
    if (!products) return null;
    for (const product of products) {
      const id = str(product.id);
      const key = str(product.product_key);
      if (id && key) productKeys.set(id, key.toLowerCase().replace(/-/g, "_"));
    }
  }

  let clicks: CampaignMeasuredCount = 0;
  const clicksByLink = new Map<string, number>(linkIds.map((id) => [id, 0]));
  if (linkIds.length > 0) {
    const events = await readRows(
      client
        .from("csp_attribution_events")
        .select("link_id, event_type")
        .in("link_id", linkIds)
        .limit(CSP_CAMPAIGN_STATS_EVENT_LIMIT),
    );
    if (!events || events.length >= CSP_CAMPAIGN_STATS_EVENT_LIMIT) {
      clicks = null;
      for (const id of linkIds) clicksByLink.set(id, Number.NaN);
    } else {
      const counted = countByLink(events, "link_id", (row) => row.event_type === "click");
      clicks = 0;
      for (const id of linkIds) {
        const n = counted.get(id) ?? 0;
        clicksByLink.set(id, n);
        clicks += n;
      }
    }
  }

  const registrations = await readRows(
    client
      .from("csp_attributed_registrations")
      .select("id, partner_id, link_id, customer_org_id")
      .eq("partner_id", partnerId)
      .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
  );
  const registrationRows =
    registrations && registrations.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
      ? registrations.filter((row) => str(row.partner_id) === partnerId)
      : null;
  const registrationsByLink = registrationRows
    ? countByLink(registrationRows, "link_id", () => true)
    : null;

  const sales = await readRows(
    client
      .from("csp_qualified_sales")
      .select("id, partner_id, customer_org_id, status, paid_periods_count")
      .eq("partner_id", partnerId)
      .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
  );
  const saleRows =
    sales && sales.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
      ? sales.filter((row) => str(row.partner_id) === partnerId && str(row.status) !== "rejected")
      : null;

  const paidSalesByLink = new Map<string, number>();
  if (saleRows && registrationRows) {
    const orgToLink = new Map<string, string>();
    for (const row of registrationRows) {
      const org = str(row.customer_org_id);
      const linkId = str(row.link_id);
      if (org && linkId && !orgToLink.has(org)) orgToLink.set(org, linkId);
    }
    for (const sale of saleRows) {
      const periods = num(sale.paid_periods_count);
      if (periods == null || periods < 1) continue;
      const org = str(sale.customer_org_id);
      const linkId = org ? orgToLink.get(org) : undefined;
      if (!linkId) continue;
      paidSalesByLink.set(linkId, (paidSalesByLink.get(linkId) ?? 0) + 1);
    }
  }

  const ledger = await readRows(
    client
      .from("csp_commission_ledger")
      .select("partner_id, entry_type, amount, currency")
      .eq("partner_id", partnerId)
      .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
  );
  const earnedCommissionByCurrency =
    ledger && ledger.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
      ? summarizeLedgerEarned(
          ledger
            .filter((row) => str(row.partner_id) === partnerId)
            .map((row) => ({
              entryType: str(row.entry_type) ?? "",
              amount: num(row.amount),
              currency: str(row.currency),
            })),
          false,
        )
      : null;

  const registrationCount = registrationRows ? registrationRows.length : null;
  const registeredSales = saleRows ? saleRows.length : null;
  const paidSales =
    saleRows && saleRows.every((row) => num(row.paid_periods_count) != null)
      ? saleRows.filter((row) => (num(row.paid_periods_count) ?? 0) >= 1).length
      : null;

  return {
    clickDefinition: "csp_attribution_events.click",
    clicks,
    registrations: registrationCount,
    paidSales,
    registeredSales,
    earnedCommissionByCurrency,
    registrationConversion: campaignConversion(registrationCount, clicks),
    paidConversion: campaignConversion(paidSales, clicks),
    links: ownLinks.flatMap((row) => {
      const linkId = str(row.id);
      if (!linkId) return [];
      const clickCount = clicksByLink.get(linkId);
      const productId = str(row.product_id);
      return [
        {
          linkId,
          code: str(row.code),
          channel: str(row.channel_origin),
          productKey: productId ? (productKeys.get(productId) ?? null) : null,
          active: row.active !== false,
          clicks: clickCount == null || Number.isNaN(clickCount) ? null : clickCount,
          registrations: registrationsByLink ? (registrationsByLink.get(linkId) ?? 0) : null,
          paidSales: saleRows && registrationRows ? (paidSalesByLink.get(linkId) ?? 0) : null,
        },
      ];
    }),
  };
}
