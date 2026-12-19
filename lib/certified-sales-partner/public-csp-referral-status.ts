/** Pure CSP public selling status — certified or active only. */
export const CSP_PUBLIC_SELLING_STATUSES = ["certified", "active"] as const;

export function isCspPublicSellingStatus(status: string | null | undefined): boolean {
  const value = String(status ?? "").trim().toLowerCase();
  return (CSP_PUBLIC_SELLING_STATUSES as readonly string[]).includes(value);
}
