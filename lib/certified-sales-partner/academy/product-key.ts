/**
 * Academy product-key helpers — platform tracks plus authorized company products.
 * Client-safe. Company keys use the same 2–32 charset as Core product_key.
 */
import { isAcademyProductId } from "./product-labels";

export const ACADEMY_PRODUCT_KEY_RE = /^[a-z0-9_]{2,32}$/;

export function isAcademyCertificateProductKey(value: string): boolean {
  const key = value.trim().toLowerCase();
  return ACADEMY_PRODUCT_KEY_RE.test(key);
}

export function isCompanyAcademyProductKey(value: string): boolean {
  const key = value.trim().toLowerCase();
  return isAcademyCertificateProductKey(key) && !isAcademyProductId(key);
}

export function normalizeAcademyProductKey(value: string): string | null {
  const key = value.trim().toLowerCase();
  return isAcademyCertificateProductKey(key) ? key : null;
}

/**
 * Stable Academy key for one merchant product family.
 * UUID hyphens are stripped so the key stays inside the 2–32 Core charset.
 */
export function merchantProductAcademyKey(productId: string): string | null {
  const compact = productId.trim().toLowerCase().replace(/-/g, "");
  if (!/^[a-f0-9]{32}$/.test(compact)) return null;
  return isCompanyAcademyProductKey(compact) ? compact : null;
}
