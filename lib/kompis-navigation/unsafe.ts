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

/** Explicit public marketing destinations only — never open-ended site crawl. */
const PUBLIC_ALLOWED_PATHS = [
  "/",
  "/sales-partner",
  "/growth-partners",
  "/kompis-web",
  "/contact/support",
  "/privacy",
  "/terms",
  "/login",
  "/register",
] as const;

function pathnameOnly(href: string): string {
  const q = href.indexOf("?");
  const h = href.indexOf("#");
  let end = href.length;
  if (q >= 0) end = Math.min(end, q);
  if (h >= 0) end = Math.min(end, h);
  return href.slice(0, end);
}

export function isSafeKompisInternalHref(value: string): boolean {
  const href = value.trim();
  if (!href) return false;
  if (href.includes("://") || href.includes("\\") || href.includes("//")) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return false;
  if (href.includes("..")) return false;
  if (!(href.startsWith("/") && !href.startsWith("//"))) return false;
  const path = pathnameOnly(href);
  if ((PUBLIC_ALLOWED_PATHS as readonly string[]).includes(path)) return true;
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
