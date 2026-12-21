/**
 * Public personal referral overview — company product list for /r/{token}.
 * Never invents commission, private rates, or unauthorized destinations.
 */

import {
  buildCspPublicLinkPath,
  isCspLinkCode,
  resolveCspProductDestination,
} from "./attribution-policy";
import { resolveConfiguredProductDisplayName } from "./academy/product-labels";
import { CSP_CATALOG_PRODUCTS } from "./product-catalog-display";
import type { CspLocaleBlock } from "./academy/types";

function exactLocaleText(block: CspLocaleBlock, locale: string): string {
  const value = (block as Readonly<Record<string, string | undefined>>)[locale];
  return typeof value === "string" ? value.trim() : "";
}

export type PublicReferralTokenKind = "csp" | "growth_partner" | "merchant_referral" | "invalid";

const GP_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

export function classifyPublicReferralToken(raw: string | null | undefined): PublicReferralTokenKind {
  const token = String(raw ?? "").trim().toLowerCase();
  if (!token || token.includes("@") || token.includes(".") || token.includes("/")) return "invalid";
  if (token === "email-salepartner") return "invalid"; // static route owns this path
  if (isCspLinkCode(token)) return "csp";
  if (/^[a-f0-9]{32}$/.test(token)) return "merchant_referral";
  if (GP_SLUG_RE.test(token) && !/^[0-9a-f]{8}-/.test(token)) return "growth_partner";
  return "invalid";
}

export type PublicReferralProductCard = {
  productKey: string;
  title: string;
  description: string;
  href: string;
  imagePath: string | null;
};

/**
 * Public sellable Aipify products for a CSP general referral.
 * Only products with an allowlisted public destination; no commission fields.
 */
export function buildCspPublicReferralProductCards(input: {
  code: string;
  channel?: string | null;
  locale?: string;
  allowedProductKeys?: readonly string[] | null;
}): PublicReferralProductCard[] {
  if (!isCspLinkCode(input.code)) return [];
  if (!input.allowedProductKeys) return [];
  const allowed = new Set(
    input.allowedProductKeys.map((key) => key.trim().toLowerCase().replace(/-/g, "_")),
  );
  if (allowed.size === 0) return [];
  const channel = (input.channel ?? "referral_link").trim() || "referral_link";
  const locale = input.locale?.trim() ?? "";
  if (!locale) return [];
  const cards: PublicReferralProductCard[] = [];
  const seen = new Set<string>();

  const pushCard = (productKey: string, title: string, description: string, imagePath: string | null) => {
    if (!productKey || seen.has(productKey)) return;
    if (resolveCspProductDestination(productKey) === null) return;
    const href = buildCspPublicLinkPath({
      code: input.code,
      productKey,
      channel,
    });
    if (!href || !title) return;
    seen.add(productKey);
    cards.push({
      productKey,
      title,
      description,
      href,
      imagePath,
    });
  };

  for (const product of CSP_CATALOG_PRODUCTS) {
    if (product.future || !product.sellable) continue;
    if (!allowed.has(product.key)) continue;
    pushCard(
      product.key,
      exactLocaleText(product.title, locale),
      exactLocaleText(product.description, locale),
      product.imagePath,
    );
  }

  for (const productKey of allowed) {
    if (seen.has(productKey)) continue;
    const catalogKey = productKey === "sales_partner_commercial" ? "sales_partner" : productKey;
    const catalog = CSP_CATALOG_PRODUCTS.find((product) => product.key === catalogKey);
    if (catalog) {
      if (catalog.future || !catalog.sellable) continue;
      pushCard(
        productKey,
        exactLocaleText(catalog.title, locale),
        exactLocaleText(catalog.description, locale),
        catalog.imagePath,
      );
      continue;
    }
    const title = resolveConfiguredProductDisplayName(productKey, locale);
    if (!title) continue;
    pushCard(productKey, title, title, null);
  }
  return cards;
}

/** Canonical remap for `/r/{token}/p/{productKey}` → `/p/{token}/{productKey}`. */
export function remapReferralProductPath(input: {
  token: string;
  productKey: string;
  searchParams: URLSearchParams;
}): string | null {
  const token = input.token.trim().toLowerCase();
  const productKey = input.productKey.trim().toLowerCase().replace(/-/g, "_");
  if (!token || !productKey) return null;
  if (isCspLinkCode(token)) {
    const channel = input.searchParams.get("channel") ?? "referral_link";
    const variant = input.searchParams.get("variant");
    const interval = input.searchParams.get("interval");
    return (
      buildCspPublicLinkPath({
        code: token,
        productKey,
        channel,
        variantKey: variant,
        billingInterval:
          interval === "month" || interval === "year" || interval === "one_time"
            ? interval
            : null,
      }) ?? null
    );
  }
  // Merchant tokens are resolved by `/r/{token}/p/{productKey}` directly.
  if (/^[a-f0-9]{32}$/.test(token)) return null;
  // Merchant-shaped tokens keep /r/.../p/... as a soft pass-through path only when
  // a destination can be composed without inventing a product catalog.
  if (resolveCspProductDestination(productKey) === null) return null;
  const qs = new URLSearchParams(input.searchParams);
  if (!qs.get("channel")) qs.set("channel", "referral_link");
  const q = qs.toString();
  return `/p/${encodeURIComponent(token)}/${encodeURIComponent(productKey)}${q ? `?${q}` : ""}`;
}
