import { sanitizeSellerGender, sanitizeSellerSalesBackground, type SellerGender } from "./shared-application-fields";

export type SharedSellerOptionalApplicationSnapshot = {
  salesBackground: string | null;
  gender: SellerGender | null;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Read shared optional fields from the canonical Core profile metadata contract. */
export function readSharedSellerOptionalFieldsFromMetadata(
  metadata: unknown,
): SharedSellerOptionalApplicationSnapshot {
  const row = asRecord(metadata);
  return {
    salesBackground:
      sanitizeSellerSalesBackground(row.sales_background) ??
      sanitizeSellerSalesBackground(row.experience),
    gender: sanitizeSellerGender(row.gender),
  };
}

export function sellerGenderDisplayKey(
  gender: string | null | undefined,
): "female" | "male" | "other" | "prefer_not_to_say" | null {
  return sanitizeSellerGender(gender);
}
