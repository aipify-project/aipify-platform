/**
 * Server-side allowlist sanitization for company seller commission terms HTML.
 * Documents are not a calculation engine — strip scripts, event handlers, and
 * unsafe URLs. Safe for Core persistence and public published reads.
 */

const ALLOWED_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "a",
  "blockquote",
  "div",
  "span",
]);

const ALLOWED_ATTRS = new Set(["href", "target", "rel", "style", "class"]);

const SAFE_STYLE =
  /^(?:text-align\s*:\s*(?:left|right|center|justify)\s*;?\s*)+$/i;

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("https://")) return true;
  if (lower.startsWith("mailto:") && !lower.includes("javascript:")) return true;
  if (lower.startsWith("/") && !lower.startsWith("//")) return true;
  return false;
}

function sanitizeStyle(value: string): string | null {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return SAFE_STYLE.test(cleaned) ? cleaned : null;
}

/**
 * Sanitize rich-text HTML for seller/commission terms.
 * Returns empty string when input is empty after strip.
 */
export function sanitizeSellerCommissionTermsHtml(raw: string | null | undefined): string {
  if (raw == null) return "";
  const input = String(raw);
  if (!input.trim()) return "";

  // Remove dangerous blocks first.
  let html = input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:iframe|object|embed|form|input|button|svg|math|link|meta)[^>]*>/gi, "");

  html = html.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (_full, tagName: string, attrs: string) => {
    const tag = tagName.toLowerCase();
    const closing = _full.startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (closing) return `</${tag}>`;

    const safeAttrs: string[] = [];
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(attrs)) != null) {
      const name = match[1].toLowerCase();
      if (name.startsWith("on")) continue;
      if (!ALLOWED_ATTRS.has(name)) continue;
      const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "").trim();
      if (name === "href") {
        if (!isSafeHref(value)) continue;
        safeAttrs.push(`href="${value.replace(/"/g, "&quot;")}"`);
        safeAttrs.push('rel="noopener noreferrer"');
        if (!safeAttrs.some((a) => a.startsWith("target="))) {
          safeAttrs.push('target="_blank"');
        }
        continue;
      }
      if (name === "target") {
        if (value === "_blank") safeAttrs.push('target="_blank"');
        continue;
      }
      if (name === "rel") {
        // Always force noopener via href path.
        continue;
      }
      if (name === "style") {
        const style = sanitizeStyle(value);
        if (style) safeAttrs.push(`style="${style}"`);
        continue;
      }
      if (name === "class") {
        const cls = value.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
        if (cls) safeAttrs.push(`class="${cls}"`);
      }
    }

    return safeAttrs.length ? `<${tag} ${safeAttrs.join(" ")}>` : `<${tag}>`;
  });

  return html.trim();
}

/** Plain-text emptiness check after sanitize (ignores tags/whitespace). */
export function sellerCommissionTermsBodyIsEmpty(sanitizedHtml: string): boolean {
  const text = sanitizedHtml
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0;
}
