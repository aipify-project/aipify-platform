/**
 * Live WooCommerce REST catalog + health (server-side only).
 * Docs: https://woocommerce.github.io/woocommerce-rest-api-docs/
 * SSRF: public hostname DNS gate before fetch. Never log keys.
 */

import "server-only";

import { assertPublicHostnameAllowed } from "@/lib/customer-website-runtime/ssrf";
import { WOOCOMMERCE_API_VERSION_DOCUMENTED } from "./woocommerce-api";
import type { CicImportCandidate } from "../import-model";
import type { CicListProductsPage } from "./types";
import type { CicWooCommerceLiveCredentials } from "./live-credentials";

const FETCH_TIMEOUT_MS = 15_000;
const PAGE_LIMIT = 50;

function normalizeHttpsStoreUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname) return null;
    // Prefer https for merchant stores; allow http only for explicit stored URL.
    return u;
  } catch {
    return null;
  }
}

async function assertStoreFetchAllowed(
  storeUrl: string,
): Promise<{ ok: true; base: URL } | { ok: false; detail: string }> {
  const base = normalizeHttpsStoreUrl(storeUrl);
  if (!base) return { ok: false, detail: "invalid_store_url" };
  const gate = await assertPublicHostnameAllowed(base.hostname, base.hostname);
  if (!gate.ok) {
    return { ok: false, detail: `ssrf_${gate.reason}` };
  }
  return { ok: true, base };
}

async function wooGet(
  credentials: CicWooCommerceLiveCredentials,
  path: string,
  query?: Record<string, string>,
): Promise<Response | { error: string }> {
  const allowed = await assertStoreFetchAllowed(credentials.storeUrl);
  if (!allowed.ok) return { error: allowed.detail };

  const u = new URL(
    `/wp-json/${WOOCOMMERCE_API_VERSION_DOCUMENTED}${path}`,
    allowed.base,
  );
  u.searchParams.set("consumer_key", credentials.consumerKey);
  u.searchParams.set("consumer_secret", credentials.consumerSecret);
  if (query) {
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(u.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      redirect: "manual",
    });
  } catch {
    return { error: "woocommerce_unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

function mapStatus(raw: string | undefined): CicImportCandidate["status"] {
  const s = (raw ?? "").toLowerCase();
  if (s === "publish") return "active";
  if (s === "draft" || s === "pending") return "draft";
  if (s === "private" || s === "trash") return "archived";
  return "draft";
}

function priceToMinor(price: string | undefined): number {
  const n = Number(price ?? "0");
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export async function probeWooCommerceLiveHealth(
  credentials: CicWooCommerceLiveCredentials,
): Promise<{ ok: boolean; detail: string; currency?: string }> {
  const res = await wooGet(credentials, "/system_status", undefined);
  if ("error" in res) return { ok: false, detail: res.error };
  // Some stores disable system_status; fall back to products?per_page=1.
  if (res.status === 401 || res.status === 403) {
    return { ok: false, detail: `woocommerce_auth_http_${res.status}` };
  }
  if (res.ok) {
    try {
      const json = (await res.json()) as {
        settings?: { currency?: string };
      };
      const currency =
        typeof json.settings?.currency === "string"
          ? json.settings.currency.trim().toUpperCase()
          : undefined;
      return {
        ok: true,
        detail: "WooCommerce REST probe succeeded.",
        currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : undefined,
      };
    } catch {
      return { ok: true, detail: "WooCommerce REST probe succeeded." };
    }
  }

  const products = await wooGet(credentials, "/products", {
    per_page: "1",
    status: "publish",
  });
  if ("error" in products) return { ok: false, detail: products.error };
  if (!products.ok) {
    return { ok: false, detail: `woocommerce_products_http_${products.status}` };
  }
  return { ok: true, detail: "WooCommerce products probe succeeded." };
}

export async function fetchWooCommerceLiveProducts(opts: {
  credentials: CicWooCommerceLiveCredentials;
  cursor: string | null;
  currency: string;
}): Promise<CicListProductsPage | { error: string }> {
  const page = opts.cursor && /^\d+$/.test(opts.cursor) ? opts.cursor : "1";
  const res = await wooGet(opts.credentials, "/products", {
    per_page: String(PAGE_LIMIT),
    page,
    status: "any",
  });
  if ("error" in res) return { error: res.error };
  if (!res.ok) return { error: `woocommerce_products_http_${res.status}` };

  const json = (await res.json()) as unknown;
  const products = Array.isArray(json) ? json : [];
  const items: CicImportCandidate[] = [];

  for (const raw of products) {
    const product =
      raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const productId = product.id != null ? String(product.id) : "";
    if (!productId) continue;
    const title =
      typeof product.name === "string" && product.name.trim()
        ? product.name.trim()
        : `Product ${productId}`;
    const description =
      typeof product.short_description === "string"
        ? product.short_description
        : typeof product.description === "string"
          ? product.description
          : null;
    const images = Array.isArray(product.images) ? product.images : [];
    const firstImage =
      images[0] && typeof images[0] === "object"
        ? (images[0] as { src?: unknown })
        : null;
    const imageUrl =
      typeof firstImage?.src === "string" ? firstImage.src : null;
    const status = mapStatus(
      typeof product.status === "string" ? product.status : undefined,
    );
    const modified =
      typeof product.date_modified_gmt === "string"
        ? product.date_modified_gmt
        : "v1";
    const variations = Array.isArray(product.variations)
      ? product.variations
      : [];

    // Simple products (or variable parents without expanding variations): one row.
    if (variations.length === 0) {
      items.push({
        externalProductId: productId,
        externalVariantId: null,
        title,
        description,
        imageUrl,
        sku: typeof product.sku === "string" ? product.sku || null : null,
        currency: opts.currency,
        priceMinor: priceToMinor(
          typeof product.price === "string" ? product.price : undefined,
        ),
        status,
        sourceVersion: `woocommerce:${productId}:${modified}`,
      });
      continue;
    }

    // Variable product: emit parent + variation id markers (detail sync later).
    for (const variationIdRaw of variations) {
      const variationId =
        variationIdRaw != null ? String(variationIdRaw) : null;
      if (!variationId) continue;
      items.push({
        externalProductId: productId,
        externalVariantId: variationId,
        title,
        description,
        imageUrl,
        sku: typeof product.sku === "string" ? product.sku || null : null,
        currency: opts.currency,
        priceMinor: priceToMinor(
          typeof product.price === "string" ? product.price : undefined,
        ),
        status,
        sourceVersion: `woocommerce:${productId}:${variationId}:${modified}`,
      });
    }
  }

  const totalPages = Number(res.headers.get("x-wp-totalpages") ?? "1");
  const current = Number(page);
  const nextCursor =
    Number.isFinite(totalPages) &&
    Number.isFinite(current) &&
    current < totalPages
      ? String(current + 1)
      : null;

  return {
    evidence: "live",
    cursor: nextCursor,
    items,
  };
}
