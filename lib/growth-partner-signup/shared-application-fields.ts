/**
 * Shared seller recruitment fields for Aipify public apply and merchant apply.
 * Optional unless a program later marks sales background as required.
 * Gender is never inferred and is not used for approval, ranking, or sales rights.
 */

export const SELLER_SALES_BACKGROUND_MAX = 2000;

export const SELLER_GENDER_VALUES = ["female", "male", "other", "prefer_not_to_say"] as const;

export type SellerGender = (typeof SELLER_GENDER_VALUES)[number];

const GENDER = new Set<string>(SELLER_GENDER_VALUES);

export function sanitizeSellerSalesBackground(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\u0000/g, "").trim();
  if (!trimmed) return null;
  return trimmed.slice(0, SELLER_SALES_BACKGROUND_MAX);
}

export function sellerSalesBackgroundTooLong(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > SELLER_SALES_BACKGROUND_MAX;
}

export function sanitizeSellerGender(value: unknown): SellerGender | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  return GENDER.has(normalized) ? (normalized as SellerGender) : null;
}

export function sellerGenderRejected(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value !== "string") return true;
  const normalized = value.trim();
  if (!normalized) return false;
  return sanitizeSellerGender(normalized) == null;
}

export type SharedSellerOptionalFields = {
  sales_background: string | null;
  gender: SellerGender | null;
};

export function parseSharedSellerOptionalFields(input: {
  sales_background?: unknown;
  experience?: unknown;
  gender?: unknown;
}): { ok: true; fields: SharedSellerOptionalFields } | { ok: false; error: string } {
  const backgroundSource =
    typeof input.sales_background === "string" && input.sales_background.trim()
      ? input.sales_background
      : input.experience;
  if (sellerSalesBackgroundTooLong(backgroundSource)) {
    return { ok: false, error: "sales_background_too_long" };
  }
  if (sellerGenderRejected(input.gender)) {
    return { ok: false, error: "gender_invalid" };
  }
  return {
    ok: true,
    fields: {
      sales_background: sanitizeSellerSalesBackground(backgroundSource),
      gender: sanitizeSellerGender(input.gender),
    },
  };
}
