/**
 * Reject arbitrary URLs, open redirects, and unsafe schemes.
 * Navigation destinations must be allowlisted internal paths only.
 */

const INTERNAL_PREFIXES = [
  "/app/",
  "/platform/",
  "/partners/",
  "/app",
  "/platform",
  "/partners",
] as const;

/** Exact public marketing destinations (no open prefix allowlist). */
const PUBLIC_EXACT_HREFS = new Set([
  "/",
  "/start",
  "/pricing",
  "/kompis-web",
  "/sales-partner",
  "/growth-partners",
  "/contact/support",
  "/knowledge/articles/become-an-aipify-seller",
]);

function splitPublicHref(href: string): { path: string; hash: string } {
  const hashIndex = href.indexOf("#");
  if (hashIndex < 0) return { path: href, hash: "" };
  return { path: href.slice(0, hashIndex) || "/", hash: href.slice(hashIndex + 1) };
}

export function isSafeKompisInternalHref(value: string): boolean {
  const href = value.trim();
  if (!href) return false;
  if (href.includes("://") || href.includes("\\") || href.includes("//")) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return false;
  if (href.includes("..")) return false;
  if (!(href.startsWith("/") && !href.startsWith("//"))) return false;
  const { path, hash } = splitPublicHref(href);
  if (hash && !/^[A-Za-z][A-Za-z0-9_-]*$/.test(hash)) return false;
  if (PUBLIC_EXACT_HREFS.has(path) || PUBLIC_EXACT_HREFS.has(href)) return true;
  return INTERNAL_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`) || path === prefix,
  );
}

/** canonical_url in knowledge may be a path OR an external reference — not an action destination. */
export function isKnowledgeCanonicalUrlSafe(value: string): boolean {
  const raw = value.trim();
  if (!raw) return true;
  if (/^(javascript|data|vbscript):/i.test(raw)) return false;
  if (raw.startsWith("/")) return isSafeKompisInternalHref(raw);
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
