/**
 * Seller campaign statistics from existing Core sources.
 *
 * Clicks are `csp_attribution_events.event_type = click` — the same measured events the
 * current sales-link list already counts. They are not unique people.
 * Registrations are attributed registrations. Paid sales require a confirmed paid period.
 * Earned commission comes from ledger `earned` rows and stays split by currency.
 * Campaign attribution here is analysis only; it does not create a commission right.
 */

import { matchesCspDateRange } from "./partner-leads-customers";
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

export type CampaignStatsPeriod = {
  dateFrom: string;
  dateTo: string;
  productKey: string | null;
};

const CAMPAIGN_STATS_DATE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeCampaignProductKey(value: string | null | undefined): string | null {
  const key = (value ?? "").trim().toLowerCase().replace(/-/g, "_");
  return key || null;
}

export function parseCampaignStatsPeriod(input: {
  dateFrom?: string | null;
  dateTo?: string | null;
  productKey?: string | null;
}): { ok: true; period: CampaignStatsPeriod } | { ok: false } {
  const dateFrom = (input.dateFrom ?? "").trim();
  const dateTo = (input.dateTo ?? "").trim();
  if (dateFrom && !CAMPAIGN_STATS_DATE.test(dateFrom)) return { ok: false };
  if (dateTo && !CAMPAIGN_STATS_DATE.test(dateTo)) return { ok: false };
  if (dateFrom && dateTo && dateFrom > dateTo) return { ok: false };
  return {
    ok: true,
    period: {
      dateFrom,
      dateTo,
      productKey: normalizeCampaignProductKey(input.productKey),
    },
  };
}

function periodActive(period: CampaignStatsPeriod | undefined): boolean {
  return Boolean(period && (period.dateFrom || period.dateTo));
}

function inPeriod(iso: unknown, period: CampaignStatsPeriod | undefined): boolean {
  if (!periodActive(period)) return true;
  return matchesCspDateRange(str(iso), period?.dateFrom, period?.dateTo);
}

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
  period?: CampaignStatsPeriod,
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
  const productFilter = period?.productKey ?? null;
  const unknownProductIdentity = ownLinks.some((row) => !str(row.product_id));
  const productScopeUnavailable = Boolean(productFilter && unknownProductIdentity);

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

  const scopedLinks = productFilter
    ? ownLinks.filter((row) => {
        const productId = str(row.product_id);
        return Boolean(productId && productKeys.get(productId) === productFilter);
      })
    : ownLinks;
  const linkIds = scopedLinks.map((row) => str(row.id)).filter((id): id is string => Boolean(id));
  const scopedLinkIds = new Set(linkIds);

  let clicks: CampaignMeasuredCount = productScopeUnavailable ? null : 0;
  const clicksByLink = new Map<string, number>(
    linkIds.map((id) => [id, productScopeUnavailable ? Number.NaN : 0]),
  );
  if (!productScopeUnavailable && linkIds.length > 0) {
    const events = await readRows(
      client
        .from("csp_attribution_events")
        .select("link_id, event_type, occurred_at")
        .in("link_id", linkIds)
        .limit(CSP_CAMPAIGN_STATS_EVENT_LIMIT),
    );
    if (!events || events.length >= CSP_CAMPAIGN_STATS_EVENT_LIMIT) {
      clicks = null;
      for (const id of linkIds) clicksByLink.set(id, Number.NaN);
    } else {
      const counted = countByLink(
        events,
        "link_id",
        (row) => row.event_type === "click" && inPeriod(row.occurred_at, period),
      );
      clicks = 0;
      for (const id of linkIds) {
        const n = counted.get(id) ?? 0;
        clicksByLink.set(id, n);
        clicks += n;
      }
    }
  }

  const registrations = productScopeUnavailable
    ? []
    : await readRows(
        client
          .from("csp_attributed_registrations")
          .select("id, partner_id, link_id, customer_org_id, registered_at")
          .eq("partner_id", partnerId)
          .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
      );
  const registrationRows = productScopeUnavailable
    ? null
    : registrations && registrations.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
      ? registrations.filter((row) => {
          if (str(row.partner_id) !== partnerId) return false;
          if (productFilter && !scopedLinkIds.has(str(row.link_id) ?? "")) return false;
          return inPeriod(row.registered_at, period);
        })
      : null;
  const registrationsByLink = registrationRows
    ? countByLink(registrationRows, "link_id", () => true)
    : null;

  const sales = await readRows(
    client
      .from("csp_qualified_sales")
      .select("id, partner_id, customer_org_id, product_id, status, paid_periods_count, attributed_at, first_confirmed_at")
      .eq("partner_id", partnerId)
      .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
  );
  const saleProductIds = [
    ...new Set((sales ?? []).map((row) => str(row.product_id)).filter((id): id is string => Boolean(id))),
  ];
  if (saleProductIds.some((id) => !productKeys.has(id))) {
    const saleProducts = await readRows(
      client
        .from("csp_sales_products")
        .select("id, product_key")
        .in("id", saleProductIds.filter((id) => !productKeys.has(id)))
        .limit(saleProductIds.length),
    );
    if (!saleProducts) return null;
    for (const product of saleProducts) {
      const id = str(product.id);
      const key = str(product.product_key);
      if (id && key) productKeys.set(id, key.toLowerCase().replace(/-/g, "_"));
    }
  }
  const saleRows =
    sales && sales.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
      ? sales.filter((row) => {
          if (str(row.partner_id) !== partnerId || str(row.status) === "rejected") return false;
          if (productFilter) {
            const productId = str(row.product_id);
            if (!productId || productKeys.get(productId) !== productFilter) return false;
          }
          return true;
        })
      : null;
  const registeredSaleRows = saleRows
    ? saleRows.filter((row) => inPeriod(row.attributed_at, period))
    : null;
  const paidSaleRows = saleRows
    ? saleRows.filter((row) => inPeriod(row.first_confirmed_at, period))
    : null;

  const paidSalesByLink = new Map<string, number>();
  if (paidSaleRows && registrationRows) {
    const orgToLink = new Map<string, string>();
    for (const row of registrationRows) {
      const org = str(row.customer_org_id);
      const linkId = str(row.link_id);
      if (org && linkId && !orgToLink.has(org)) orgToLink.set(org, linkId);
    }
    for (const sale of paidSaleRows) {
      const periods = num(sale.paid_periods_count);
      if (periods == null || periods < 1) continue;
      const org = str(sale.customer_org_id);
      const linkId = org ? orgToLink.get(org) : undefined;
      if (!linkId) continue;
      paidSalesByLink.set(linkId, (paidSalesByLink.get(linkId) ?? 0) + 1);
    }
  }

  const ledger = productScopeUnavailable
    ? []
    : await readRows(
        client
          .from("csp_commission_ledger")
          .select("partner_id, qualified_sale_id, entry_type, amount, currency, created_at")
          .eq("partner_id", partnerId)
          .limit(CSP_CAMPAIGN_STATS_ROW_LIMIT),
      );
  const saleIdsForProduct = productFilter
    ? new Set((saleRows ?? []).map((row) => str(row.id)).filter((id): id is string => Boolean(id)))
    : null;
  const earnedCommissionByCurrency =
    productScopeUnavailable
      ? null
      : ledger && ledger.length < CSP_CAMPAIGN_STATS_ROW_LIMIT
        ? summarizeLedgerEarned(
            ledger
              .filter((row) => {
                if (str(row.partner_id) !== partnerId) return false;
                if (!inPeriod(row.created_at, period)) return false;
                if (saleIdsForProduct) {
                  const saleId = str(row.qualified_sale_id);
                  if (!saleId || !saleIdsForProduct.has(saleId)) return false;
                }
                return true;
              })
              .map((row) => ({
                entryType: str(row.entry_type) ?? "",
                amount: num(row.amount),
                currency: str(row.currency),
              })),
            false,
          )
        : null;

  const registrationCount = productScopeUnavailable ? null : registrationRows ? registrationRows.length : null;
  const registeredSales = productScopeUnavailable ? null : registeredSaleRows ? registeredSaleRows.length : null;
  const paidSales = productScopeUnavailable
    ? null
    : paidSaleRows && paidSaleRows.every((row) => num(row.paid_periods_count) != null)
      ? paidSaleRows.filter((row) => (num(row.paid_periods_count) ?? 0) >= 1).length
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
    links: scopedLinks.flatMap((row) => {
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
          paidSales: paidSaleRows && registrationRows ? (paidSalesByLink.get(linkId) ?? 0) : null,
        },
      ];
    }),
  };
}
