/**
 * Allowlisted APP growth destinations.
 * Client-supplied hrefs are never authorization.
 */

const INTERNAL_PATHS = new Set([
  "/app",
  "/app/explore",
  "/app/store",
  "/app/profile",
  "/app/growth-partner",
  "/app/sales-partner",
  "/app/sales-partner/academy",
  "/register",
  "/start",
  "/growth-partners",
  "/growth-partners#apply",
]);

const PUBLIC_AIPIFY_PATHS = new Set([
  "/growth-partners",
  "/growth-partners#apply",
  "/start",
  "/sales-partner",
  "/pricing",
]);

export type GrowthPlacement =
  | "seller_program"
  | "product_discovery"
  | "academy"
  | "start_business"
  | "general";

export const GROWTH_PLACEMENTS: readonly GrowthPlacement[] = [
  "seller_program",
  "product_discovery",
  "academy",
  "start_business",
  "general",
];

export function isGrowthPlacement(value: string): value is GrowthPlacement {
  return (GROWTH_PLACEMENTS as readonly string[]).includes(value);
}

function stripQuery(path: string): string {
  const hashIndex = path.indexOf("#");
  const queryIndex = path.indexOf("?");
  const cut =
    hashIndex === -1
      ? queryIndex
      : queryIndex === -1
        ? hashIndex
        : Math.min(hashIndex, queryIndex);
  return cut === -1 ? path : path.slice(0, cut);
}

export function sanitizeGrowthDestination(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.includes("\\") || value.includes("@")) return null;
  if (value.startsWith("//")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https:\/\/(www\.)?aipify\.ai([/:?#]|$)/i.test(value)) {
    return null;
  }

  if (/^https:\/\/(www\.)?aipify\.ai([/:?#]|$)/i.test(value)) {
    try {
      const url = new URL(value);
      if (url.hostname !== "aipify.ai" && url.hostname !== "www.aipify.ai") return null;
      const path = `${url.pathname}${url.hash}`;
      if (!PUBLIC_AIPIFY_PATHS.has(path) && !PUBLIC_AIPIFY_PATHS.has(url.pathname)) return null;
      return `https://aipify.ai${url.pathname}${url.search}${url.hash}`;
    } catch {
      return null;
    }
  }

  if (!value.startsWith("/")) return null;
  const path = stripQuery(value);
  const withHash = value.includes("#") ? `${path}${value.slice(value.indexOf("#"))}` : path;
  if (INTERNAL_PATHS.has(withHash) || INTERNAL_PATHS.has(path)) {
    if (path === "/app/store") return "/app/explore";
    return value.startsWith("/growth-partners") || value.startsWith("/start")
      ? `https://aipify.ai${value}`
      : value;
  }
  if (path.startsWith("/app/store/") || path.startsWith("/app/sales-partner/academy")) {
    return value;
  }
  return null;
}

export function sellerApplyHref(locale: string): string {
  const lang = locale.trim() || "en";
  return `https://aipify.ai/growth-partners?lang=${encodeURIComponent(lang)}#apply`;
}

export function productStoreHref(): string {
  return "/app/explore";
}
