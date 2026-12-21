/**
 * Certified Seller badge for system-generated partner signatures / locked email.
 * Partners cannot edit the badge; it is inserted only when certification is active.
 * Supports multiple product certifications from the same Core records.
 *
 * Platform (Aipify) courses may use the Aipify Sales Partner qualification label.
 * Company-issued courses must never claim "Certified Aipify Sales Partner" — use
 * product + issuer identity instead.
 */

import { academyProductDisplayName, isAcademyProductId } from "./academy/product-labels";
import { isCompanyAcademyProductKey } from "./academy/product-key";
import type { CspAcademyProductId } from "./academy/types";

/** @deprecated Prefer buildCertifiedSellerBadge with product/issuer context. */
export const CSP_CERTIFIED_SELLER_BADGE_TEXT = "Certified Aipify Sales Partner" as const;

export type CspSignatureBadgeInput = {
  /** Product-specific certification must be passed and not revoked. */
  certificationActive: boolean;
  /** Partner must not be suspended/rejected/terminated. */
  partnerActive: boolean;
  /** Optional product label, e.g. "Kompis Web". */
  productLabel?: string | null;
  /** platform (default) vs company merchant issuer. */
  issuerKind?: "platform" | "company";
  /** Required for company issuers — legal/display company name. */
  issuerName?: string | null;
  /** Public verification URL for this exact certification. */
  verifyUrl?: string | null;
};

export type CspSignatureBadge = {
  show: boolean;
  text: string;
  html: string;
};

export type CspMultiCertificationBadgeInput = {
  partnerActive: boolean;
  /** Active product keys (only valid, non-revoked certifications). */
  certifiedProductKeys: readonly string[];
  locale?: string;
  /** Optional issuer map by product key (defaults to platform/Aipify). */
  issuerByProductKey?: Readonly<
    Record<string, { kind: "platform" | "company"; name: string }>
  >;
  /** Optional product titles for company badges. */
  productLabelByKey?: Readonly<Record<string, string>>;
  verifyUrlByProductKey?: Readonly<Record<string, string>>;
};

function qualificationText(input: {
  productLabel?: string | null;
  issuerKind?: "platform" | "company";
  issuerName?: string | null;
}): string {
  const product =
    typeof input.productLabel === "string" && input.productLabel.trim().length > 0
      ? input.productLabel.trim()
      : "";
  if (input.issuerKind === "company") {
    const issuer = (input.issuerName ?? "").trim();
    if (product && issuer) return `Certified – ${product} · ${issuer}`;
    if (product) return `Certified – ${product}`;
    if (issuer) return `Certified · ${issuer}`;
    return "Certified";
  }
  return product ? `${CSP_CERTIFIED_SELLER_BADGE_TEXT} – ${product}` : CSP_CERTIFIED_SELLER_BADGE_TEXT;
}

/** Builds the non-editable certification badge fragment for signatures. */
export function buildCertifiedSellerBadge(input: CspSignatureBadgeInput): CspSignatureBadge {
  const show = input.certificationActive === true && input.partnerActive === true;
  if (!show) {
    return { show: false, text: "", html: "" };
  }
  const text = qualificationText({
    productLabel: input.productLabel,
    issuerKind: input.issuerKind ?? "platform",
    issuerName: input.issuerName,
  });
  const verifyUrl = (input.verifyUrl ?? "").trim();
  const badge =
    `<span data-csp-certified-badge="1" style="display:inline-block;font-weight:600;color:#167A53;` +
    `border:1px solid #7253EA;border-radius:8px;padding:4px 10px;background:#F6F8FC">` +
    `${escapeAttr(text)}</span>`;
  const html = verifyUrl
    ? `${badge}<a href="${escapeAttr(verifyUrl)}" style="margin-left:8px;color:#7C3AED;text-decoration:none;">${escapeAttr(verifyUrl)}</a>`
    : badge;
  return { show: true, text, html };
}

/**
 * Builds signature fragments for all valid certifications (no duplicates, stable product order).
 * Only verified/active product certifications appear — never revoked or unverified.
 */
export function buildCertifiedSellerBadges(
  input: CspMultiCertificationBadgeInput,
): CspSignatureBadge[] {
  if (input.partnerActive !== true) return [];
  const locale = input.locale?.trim() ?? "";
  if (!locale) return [];
  const preferredOrder: CspAcademyProductId[] = ["kompis_web", "kompis_bedrift", "sales_partner"];
  const normalized = [
    ...new Set(input.certifiedProductKeys.map((k) => k.trim().toLowerCase()).filter(Boolean)),
  ];
  const platformActive = normalized.filter((k): k is CspAcademyProductId => isAcademyProductId(k));
  const companyActive = normalized.filter((k) => isCompanyAcademyProductKey(k)).sort();
  const orderedPlatform = preferredOrder.filter((id) => platformActive.includes(id));

  const out: CspSignatureBadge[] = [];
  for (const productKey of orderedPlatform) {
    const issuer = input.issuerByProductKey?.[productKey];
    const productLabel = academyProductDisplayName(productKey, locale);
    out.push(
      buildCertifiedSellerBadge({
        certificationActive: true,
        partnerActive: true,
        productLabel,
        issuerKind: issuer?.kind ?? "platform",
        issuerName: issuer?.name ?? null,
        verifyUrl: input.verifyUrlByProductKey?.[productKey] ?? null,
      }),
    );
  }
  for (const productKey of companyActive) {
    const issuer = input.issuerByProductKey?.[productKey];
    if (issuer?.kind !== "company" || !issuer.name.trim()) continue;
    out.push(
      buildCertifiedSellerBadge({
        certificationActive: true,
        partnerActive: true,
        productLabel: input.productLabelByKey?.[productKey]?.trim() || productKey,
        issuerKind: "company",
        issuerName: issuer.name,
        verifyUrl: input.verifyUrlByProductKey?.[productKey] ?? null,
      }),
    );
  }
  return out;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Badge must disappear on suspension or certification revocation. */
export function shouldShowCertifiedBadge(input: CspSignatureBadgeInput): boolean {
  return buildCertifiedSellerBadge(input).show;
}
