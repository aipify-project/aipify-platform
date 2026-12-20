/**
 * Canonical APP product store is /app/explore.
 * Legacy /app/software bookmarks redirect here with allowlisted query params only.
 * Never follow client-supplied absolute URLs or open redirects.
 */

import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import { catalogHref, getStoreProductTab } from "@/lib/app-portal/customer-catalog/presentation";
import { isValidAppProductKeyParam } from "./app-customer-journey";

const SAFE_TOKEN = /^[a-z0-9_-]{1,64}$/i;
const SAFE_RETURN = /^\/app(?:\/[a-z0-9._~-]+)*\/?(?:\?[a-z0-9._~=&%-]*)?$/i;

export type LegacyStoreSearchParams = {
  category?: string | string[];
  scope?: string | string[];
  interval?: string | string[];
  product?: string | string[];
  variant?: string | string[];
  view?: string | string[];
  tab?: string | string[];
  returnTo?: string | string[];
  lang?: string | string[];
  locale?: string | string[];
};

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

function safeToken(value: string | null): string | null {
  if (!value) return null;
  return SAFE_TOKEN.test(value) ? value.toLowerCase() : null;
}

function safeReturnTo(value: string | null): string | null {
  if (!value) return null;
  if (value.includes("\\") || value.includes("@") || value.startsWith("//")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  return SAFE_RETURN.test(value) ? value : null;
}

export function canonicalCustomerStoreHref(input: {
  productKey?: string | null;
  searchParams?: LegacyStoreSearchParams | null;
}): string {
  const params = input.searchParams ?? {};
  const productFromPath = input.productKey?.trim().toLowerCase() ?? "";
  const product =
    (productFromPath && isValidAppProductKeyParam(productFromPath) ? productFromPath : null) ??
    safeToken(firstParam(params.product));
  const category = safeToken(firstParam(params.category));
  const intervalRaw = firstParam(params.interval)?.toLowerCase() ?? null;
  const interval = intervalRaw === "year" || intervalRaw === "month" ? intervalRaw : null;
  const view = firstParam(params.view) === "seller" ? "seller" : null;
  const tabRaw = safeToken(firstParam(params.tab));
  const tab = tabRaw ? getStoreProductTab(tabRaw) : undefined;
  const variant = safeToken(firstParam(params.variant));
  const returnTo = safeReturnTo(firstParam(params.returnTo));
  const locale = safeToken(firstParam(params.lang) ?? firstParam(params.locale));
  const licensed = (firstParam(params.scope) ?? "").toLowerCase() === "licensed";

  if (licensed && !product) {
    return "/app/account/subscription?tab=products";
  }

  const href = catalogHref({
    category: category && category !== "all" ? category : "all",
    interval,
    product: product ?? undefined,
    tab: product && tab && tab !== "overview" ? tab : undefined,
  });

  const extra = new URLSearchParams();
  if (view) extra.set("view", view);
  if (variant) extra.set("variant", variant);
  if (returnTo) extra.set("returnTo", returnTo);
  if (locale) extra.set("lang", locale);
  const extraQuery = extra.toString();
  if (!extraQuery) return href;
  return href.includes("?") ? `${href}&${extraQuery}` : `${CUSTOMER_CATALOG_ROUTE}?${extraQuery}`;
}
