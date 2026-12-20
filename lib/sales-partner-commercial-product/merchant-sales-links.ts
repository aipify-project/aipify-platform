/**
 * Merchant sales links — destination is the merchant store/website, not Aipify catalog.
 * Persist/issue stay fail-closed until Core YES.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";

export type MerchantSalesLinkDraft = {
  label: string;
  destinationUrl: string;
  /** Optional path/query appended for a specific external product — not a catalog import. */
  destinationPath: string;
};

export type MerchantSalesLinkValidation =
  | { ok: true; value: MerchantSalesLinkDraft }
  | { ok: false; issues: string[] };

export type MerchantSalesLinkListItem = {
  id: string;
  label: string;
  destination_url: string | null;
  destination_path: string | null;
  status: string;
  share_path: string | null;
  created_at: string | null;
};

const MERCHANT_SALES_LINK_TOKEN_RE = /^[a-f0-9]{32}$/;

/** Canonical public share path from a Core-issued token. Never invents a token. */
export function merchantSalesLinkSharePath(token: string | null | undefined): string | null {
  if (typeof token !== "string") return null;
  const trimmed = token.trim().toLowerCase();
  if (!MERCHANT_SALES_LINK_TOKEN_RE.test(trimmed)) return null;
  return `/r/${trimmed}`;
}

function asTrimmed(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function mapMerchantSalesLinkList(raw: unknown): MerchantSalesLinkListItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MerchantSalesLinkListItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = asTrimmed(row.id);
    const label = asTrimmed(row.label);
    if (!id || !label) continue;
    out.push({
      id,
      label,
      destination_url: asTrimmed(row.destination_url),
      destination_path: asTrimmed(row.destination_path),
      status: asTrimmed(row.status) ?? "active",
      share_path: merchantSalesLinkSharePath(asTrimmed(row.token)),
      created_at: asTrimmed(row.created_at),
    });
  }
  return out;
}

const MERCHANT_SALES_LINK_WRITES_COMPILE = false;
export const MERCHANT_SALES_LINK_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "MERCHANT_SALES_LINK_WRITES_ACTIVATED",
  MERCHANT_SALES_LINK_WRITES_COMPILE,
);

function isHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateMerchantSalesLinkDraft(
  input: Partial<MerchantSalesLinkDraft>,
): MerchantSalesLinkValidation {
  const issues: string[] = [];
  const label = (input.label ?? "").trim();
  const destinationUrl = (input.destinationUrl ?? "").trim();
  const destinationPath = (input.destinationPath ?? "").trim();

  if (!label || label.length > 120) issues.push("label_invalid");
  if (!destinationUrl || !isHttpsUrl(destinationUrl)) issues.push("destination_https_required");
  if (destinationPath.startsWith("http")) issues.push("path_must_be_relative");
  if (destinationPath.includes("://")) issues.push("path_must_be_relative");

  if (issues.length) return { ok: false, issues };
  return {
    ok: true,
    value: { label, destinationUrl, destinationPath },
  };
}

export function buildMerchantTrackingHref(input: {
  destinationUrl: string;
  destinationPath: string;
  token: string;
}): string {
  const base = new URL(input.destinationUrl);
  if (input.destinationPath) {
    const path = input.destinationPath.startsWith("/")
      ? input.destinationPath
      : `/${input.destinationPath}`;
    base.pathname = path.split("?")[0] || base.pathname;
    const q = path.includes("?") ? path.slice(path.indexOf("?") + 1) : "";
    if (q) {
      const params = new URLSearchParams(q);
      params.forEach((v, k) => base.searchParams.set(k, v));
    }
  }
  base.searchParams.set("aipify_sp", input.token);
  return base.toString();
}

/**
 * Compose CIC seller share path shapes with merchant store destinations.
 * Does not activate Core sales-link writers.
 */
export function buildMerchantCicShareBundle(input: {
  referralToken: string;
  sellerMembershipId: string;
  destinationUrl: string;
  productId?: string | null;
  collectionId?: string | null;
  productPath?: string;
}): {
  general: { path: string; trackingHref: string };
  product: { path: string; trackingHref: string } | null;
  collection: { path: string; trackingHref: string } | null;
} {
  const generalPath = `/r/${input.referralToken}`;
  const productPath =
    input.productId != null && input.productId !== ""
      ? `/r/${input.referralToken}/p/${input.productId}`
      : null;
  const collectionPath =
    input.collectionId != null && input.collectionId !== ""
      ? `/r/${input.referralToken}/c/${input.collectionId}`
      : null;

  return {
    general: {
      path: generalPath,
      trackingHref: buildMerchantTrackingHref({
        destinationUrl: input.destinationUrl,
        destinationPath: "",
        token: input.referralToken,
      }),
    },
    product: productPath
      ? {
          path: productPath,
          trackingHref: buildMerchantTrackingHref({
            destinationUrl: input.destinationUrl,
            destinationPath: input.productPath ?? "",
            token: input.referralToken,
          }),
        }
      : null,
    collection: collectionPath
      ? {
          path: collectionPath,
          trackingHref: buildMerchantTrackingHref({
            destinationUrl: input.destinationUrl,
            destinationPath: "",
            token: input.referralToken,
          }),
        }
      : null,
  };
}
