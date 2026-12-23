/**
 * Canonical APP seller Academy destinations and safe return targets.
 * Training never opens sales rights, workspace purchase, or a second portal.
 */

export const SELLER_ACADEMY_HUB_ROUTE = "/app/sales-partner/academy";
export const SELLER_ACADEMY_CERTIFICATES_ROUTE = "/app/sales-partner/certificates";
export const SELLER_SALES_GUIDE_ROUTE = "/app/sales-partner/tools";
export const SELLER_OVERVIEW_ROUTE = "/app/sales-partner";
export const SELLER_PRODUCTS_ROUTE = "/app/sales-partner/products";

const SAFE_RETURN_PREFIXES = [
  SELLER_OVERVIEW_ROUTE,
  SELLER_PRODUCTS_ROUTE,
  SELLER_ACADEMY_HUB_ROUTE,
  SELLER_ACADEMY_CERTIFICATES_ROUTE,
  "/app/academy",
  "/app/profile",
] as const;

export function isSellerAcademyLearnerPath(pathname: string | null | undefined): boolean {
  const path = (pathname ?? "").trim();
  return (
    path === SELLER_ACADEMY_HUB_ROUTE ||
    path.startsWith(`${SELLER_ACADEMY_HUB_ROUTE}/`) ||
    path === SELLER_ACADEMY_CERTIFICATES_ROUTE ||
    path.startsWith(`${SELLER_ACADEMY_CERTIFICATES_ROUTE}/`) ||
    path === SELLER_SALES_GUIDE_ROUTE
  );
}

export function firstSellerAcademySearchParam(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
}

export function sanitizeSellerAcademyReturnTo(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("://")) {
    return null;
  }
  const path = value.split("?")[0]?.split("#")[0] ?? "";
  const allowed = SAFE_RETURN_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`),
  );
  return allowed ? value : null;
}

export function buildSellerAcademyHref(input?: {
  product?: string | null;
  returnTo?: string | null;
}): string {
  const params = new URLSearchParams();
  const product = input?.product?.trim();
  if (product) params.set("product", product);
  const returnTo = sanitizeSellerAcademyReturnTo(input?.returnTo);
  if (returnTo) params.set("returnTo", returnTo);
  const query = params.toString();
  return query ? `${SELLER_ACADEMY_HUB_ROUTE}?${query}` : SELLER_ACADEMY_HUB_ROUTE;
}

export function sellerAcademyLoginHref(input?: {
  product?: string | null;
  returnTo?: string | null;
}): string {
  return `/login?next=${encodeURIComponent(buildSellerAcademyHref(input))}`;
}
