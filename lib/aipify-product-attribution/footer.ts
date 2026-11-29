/**
 * Product of Aipify footer — HTML + plain text.
 * Tenant branding may sit above this mark; the mark itself is not removable.
 */

import { AIPIFY_PRODUCT_ATTRIBUTION_LABEL } from "./constants";
import { buildProductOfAipifyHref } from "./url";
import type {
  AipifyProductAttributionChannel,
  AipifyProductAttributionModule,
  AipifyProductAttributionPlacement,
} from "./constants";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type ProductOfAipifyFooterParts = {
  label: string;
  href: string;
  html: string;
  plainText: string;
};

export function buildProductOfAipifyFooter(input: {
  module: AipifyProductAttributionModule;
  channel: AipifyProductAttributionChannel;
  placement: AipifyProductAttributionPlacement;
  templateKey?: string | null;
}): ProductOfAipifyFooterParts {
  const href = buildProductOfAipifyHref(input);
  const label = AIPIFY_PRODUCT_ATTRIBUTION_LABEL;
  const html = `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#64748b;"><a href="${escapeHtml(href)}" style="color:#64748b;text-decoration:underline;">${escapeHtml(label)}</a></p>`;
  const plainText = `${label}\n${href}`;
  return { label, href, html, plainText };
}
