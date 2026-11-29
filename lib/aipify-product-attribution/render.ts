/**
 * HTML + plain-text Product of Aipify footer fragments for system email and shells.
 */

import {
  AIPIFY_PRODUCT_ATTRIBUTION_LABEL,
} from "./constants";
import {
  buildProductOfAipifyUrl,
  type BuildProductOfAipifyUrlInput,
} from "./url";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export type ProductOfAipifyFooterRender = {
  label: string;
  href: string;
  html: string;
  plainText: string;
};

export function renderProductOfAipifyFooter(
  input: BuildProductOfAipifyUrlInput,
): ProductOfAipifyFooterRender | null {
  const built = buildProductOfAipifyUrl(input);
  if (!built.ok) return null;
  const label = AIPIFY_PRODUCT_ATTRIBUTION_LABEL;
  const href = built.href;
  const html = `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#64748b;text-align:center;"><a href="${escapeHtml(href)}" style="color:#64748b;text-decoration:underline;" rel="noopener noreferrer">${escapeHtml(label)}</a></p>`;
  const plainText = `\n\n—\n${label}\n${href}\n`;
  return { label, href, html, plainText };
}

/** Tenants cannot override or omit this mark via branding settings. */
export function assertProductOfAipifyAttributionImmutable(
  brandingAllowsRemoval: boolean | undefined,
): boolean {
  return brandingAllowsRemoval !== true;
}
