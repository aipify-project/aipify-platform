/**
 * Global SEO & AI Discovery — indexable public surface (Agent 3).
 * Cookie UI locales are not separate URLs; canonical host is aipify.ai only.
 */

export const PUBLIC_SEO_CANONICAL_HOST = "https://aipify.ai";

/** Paths allowed in sitemap.xml — must stay 200 + indexable. */
export const PUBLIC_SEO_SITEMAP_PATHS = [
  "",
  "/sales-partner",
  "/privacy",
  "/terms",
  "/cookies",
  "/dpa",
  "/subscription-refund",
  "/growth-partners",
  "/certified-sales-partner",
  "/contact/support",
  "/company",
  "/security",
  "/how-aipify-works",
  "/knowledge",
  "/knowledge/articles/what-is-aipify",
  "/knowledge/articles/buddy-web-for-websites",
  "/knowledge/articles/buddy-business-vs-buddy-web",
  "/knowledge/articles/sales-partner-seller-network",
  "/knowledge/articles/become-an-aipify-seller",
  "/knowledge/articles/aipify-app-workspace",
  "/knowledge/articles/aipify-trust-and-security",
  "/knowledge/articles/aipify-common-questions",
] as const;

export type PublicSeoSitemapPath = (typeof PUBLIC_SEO_SITEMAP_PATHS)[number];

/** Intentionally noindex (auth, gated, incomplete, or duplicate). */
export const PUBLIC_SEO_INTENTIONAL_NOINDEX_PATHS = [
  "/start",
  "/product",
  "/pricing",
  "/login",
  "/register",
  "/app",
  "/platform",
  "/dashboard",
  "/super",
  "/sell",
  "/kompis-web",
  "/book-demo",
] as const;

/** Discovery article slugs introduced for SEO Master V1. */
export const PUBLIC_SEO_DISCOVERY_ARTICLE_SLUGS = [
  "what-is-aipify",
  "buddy-web-for-websites",
  "buddy-business-vs-buddy-web",
  "sales-partner-seller-network",
  "become-an-aipify-seller",
  "aipify-app-workspace",
  "aipify-trust-and-security",
  "aipify-common-questions",
] as const;

export function publicSeoCanonicalUrl(path: string): string {
  if (!path || path === "/") return `${PUBLIC_SEO_CANONICAL_HOST}/`;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${PUBLIC_SEO_CANONICAL_HOST}${normalized}`;
}

export type BreadcrumbItem = { name: string; path: string };

export function buildBreadcrumbListJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: publicSeoCanonicalUrl(item.path),
    })),
  };
}

/**
 * Compact source-to-claim inventory for public copy.
 * verification: verified | qualified | dependency | unknown
 */
export const PUBLIC_SEO_SOURCE_CLAIMS = [
  {
    claim: "Aipify Group AS — Norwegian-developed platform based in Bergen",
    source: "Owner direction + public company copy",
    audience: "public",
    verification: "verified",
  },
  {
    claim: "Slogan: Aipify Works for You",
    source: "Brand / owner direction",
    audience: "public",
    verification: "verified",
  },
  {
    claim: "Kompis/Buddy Web free: 150 answers total, no card",
    source: "Product Center / Core entitlement (Agent 1 catalog)",
    audience: "public",
    verification: "qualified",
  },
  {
    claim: "Kompis/Buddy Web Standard 2,500/mo · Pro 10,000/mo",
    source: "Product Center / Core",
    audience: "public",
    verification: "qualified",
  },
  {
    claim: "Sales Partner capacities 10 / 50 / 100 / 250 sellers; 50 Best Choice",
    source: "Sales Partner public cards + Core",
    audience: "public",
    verification: "qualified",
  },
  {
    claim: "Aipify Seller program free to join (approval/eligibility); not Sales Partner purchase",
    source: "Own Seller Recruitment V1 LIVE",
    audience: "public",
    verification: "verified",
  },
  {
    claim: "Direct checkout operational",
    source: "Agent 1 ownership",
    audience: "public",
    verification: "dependency",
  },
  {
    claim: "Shopify App Store / WooCommerce marketplace listing",
    source: "Agent 4 provider readiness",
    audience: "public",
    verification: "unknown",
  },
  {
    claim: "TikTok Shop",
    source: "Owner roadmap",
    audience: "public",
    verification: "qualified",
    note: "Planned — not an operational claim",
  },
  {
    claim: "Published public_aipify Core knowledge projection",
    source: "Agent 5 publication",
    audience: "public_aipify",
    verification: "dependency",
  },
] as const;
