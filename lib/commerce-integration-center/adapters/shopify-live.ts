/**
 * Live Shopify Admin API catalog + health (server-side only).
 * Docs: https://shopify.dev/docs/api/admin-rest
 * Never log access tokens.
 */

import "server-only";

import { SHOPIFY_API_VERSION_DOCUMENTED } from "./shopify-api";
import type { CicImportCandidate } from "../import-model";
import type { CicListProductsPage } from "./types";
import type { CicShopifyLiveCredentials } from "./live-credentials";

const FETCH_TIMEOUT_MS = 15_000;
const PAGE_LIMIT = 50;

function adminUrl(shop: string, path: string, query?: Record<string, string>): string {
  const u = new URL(
    `https://${shop}/admin/api/${SHOPIFY_API_VERSION_DOCUMENTED}${path}`,
  );
  if (query) {
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  }
  return u.toString();
}

async function shopifyGet(
  credentials: CicShopifyLiveCredentials,
  path: string,
  query?: Record<string, string>,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(adminUrl(credentials.shop, path, query), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-Shopify-Access-Token": credentials.accessToken,
      },
      signal: controller.signal,
      redirect: "error",
    });
  } finally {
    clearTimeout(timer);
  }
}

function mapStatus(raw: string | undefined): CicImportCandidate["status"] {
  const s = (raw ?? "").toLowerCase();
  if (s === "active") return "active";
  if (s === "draft") return "draft";
  if (s === "archived") return "archived";
  return "draft";
}

function priceToMinor(price: string | undefined): number {
  const n = Number(price ?? "0");
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export async function fetchShopifyShopCurrency(
  credentials: CicShopifyLiveCredentials,
): Promise<{ ok: true; currency: string } | { ok: false; detail: string }> {
  try {
    const res = await shopifyGet(credentials, "/shop.json");
    if (!res.ok) {
      return { ok: false, detail: `shopify_shop_http_${res.status}` };
    }
    const json = (await res.json()) as {
      shop?: { currency?: string };
    };
    const currency =
      typeof json.shop?.currency === "string"
        ? json.shop.currency.trim().toUpperCase()
        : "";
    if (!/^[A-Z]{3}$/.test(currency)) {
      return { ok: false, detail: "shopify_currency_unavailable" };
    }
    return { ok: true, currency };
  } catch {
    return { ok: false, detail: "shopify_shop_unreachable" };
  }
}

export async function fetchShopifyLiveProducts(opts: {
  credentials: CicShopifyLiveCredentials;
  cursor: string | null;
  currency: string;
}): Promise<CicListProductsPage | { error: string }> {
  const query: Record<string, string> = {
    limit: String(PAGE_LIMIT),
    fields:
      "id,title,body_html,status,updated_at,image,variants",
  };
  if (opts.cursor) query.page_info = opts.cursor;

  let res: Response;
  try {
    res = await shopifyGet(opts.credentials, "/products.json", query);
  } catch {
    return { error: "shopify_products_unreachable" };
  }
  if (!res.ok) {
    return { error: `shopify_products_http_${res.status}` };
  }

  const json = (await res.json()) as {
    products?: Array<Record<string, unknown>>;
  };
  const products = Array.isArray(json.products) ? json.products : [];
  const items: CicImportCandidate[] = [];

  for (const product of products) {
    const productId = product.id != null ? String(product.id) : "";
    if (!productId) continue;
    const title =
      typeof product.title === "string" && product.title.trim()
        ? product.title.trim()
        : `Product ${productId}`;
    const description =
      typeof product.body_html === "string" ? product.body_html : null;
    const imageObj =
      product.image && typeof product.image === "object"
        ? (product.image as { src?: unknown })
        : null;
    const imageUrl =
      typeof imageObj?.src === "string" ? imageObj.src : null;
    const status = mapStatus(
      typeof product.status === "string" ? product.status : undefined,
    );
    const updatedAt =
      typeof product.updated_at === "string" ? product.updated_at : "v1";
    const variants = Array.isArray(product.variants) ? product.variants : [];

    if (variants.length === 0) {
      items.push({
        externalProductId: productId,
        externalVariantId: null,
        title,
        description,
        imageUrl,
        sku: null,
        currency: opts.currency,
        priceMinor: 0,
        status,
        sourceVersion: `shopify:${productId}:${updatedAt}`,
      });
      continue;
    }

    for (const rawVariant of variants) {
      const variant =
        rawVariant && typeof rawVariant === "object"
          ? (rawVariant as Record<string, unknown>)
          : {};
      const variantId = variant.id != null ? String(variant.id) : null;
      const variantTitle =
        typeof variant.title === "string" ? variant.title.trim() : "";
      const displayTitle =
        variantTitle && variantTitle.toLowerCase() !== "default title"
          ? `${title} — ${variantTitle}`
          : title;
      items.push({
        externalProductId: productId,
        externalVariantId: variantId,
        title: displayTitle,
        description,
        imageUrl,
        sku: typeof variant.sku === "string" ? variant.sku || null : null,
        currency: opts.currency,
        priceMinor: priceToMinor(
          typeof variant.price === "string" ? variant.price : undefined,
        ),
        status,
        sourceVersion: `shopify:${productId}:${variantId ?? "0"}:${updatedAt}`,
      });
    }
  }

  const link = res.headers.get("link") ?? res.headers.get("Link") ?? "";
  const nextMatch = link.match(/<[^>]*[?&]page_info=([^&>]+)[^>]*>;\s*rel="next"/i);
  const nextCursor = nextMatch?.[1] ? decodeURIComponent(nextMatch[1]) : null;

  return {
    evidence: "live",
    cursor: nextCursor,
    items,
  };
}

export async function probeShopifyLiveHealth(
  credentials: CicShopifyLiveCredentials,
): Promise<{ ok: boolean; detail: string; currency?: string }> {
  const shop = await fetchShopifyShopCurrency(credentials);
  if (!shop.ok) {
    return { ok: false, detail: shop.detail };
  }
  return {
    ok: true,
    detail: "Shopify Admin API shop probe succeeded.",
    currency: shop.currency,
  };
}
