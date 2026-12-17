/**
 * Trusted allowlist HTML sanitizer for company seller commission terms.
 *
 * Authoritative APP/server parser — not SQL regex alone.
 * Tokenizes tags and rebuilds an allowlisted document tree; strips scripts,
 * event handlers, and unsafe URLs. Core SQL may apply defense-in-depth only.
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

const VOID_TAGS = new Set(["br"]);

const SAFE_STYLE =
  /^(?:text-align\s*:\s*(?:left|right|center|justify)\s*;?\s*)+$/i;

type AttrMap = Record<string, string>;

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

function parseAttributes(raw: string): AttrMap {
  const attrs: AttrMap = {};
  const attrRe =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(raw)) != null) {
    const name = match[1].toLowerCase();
    if (name.startsWith("on")) continue;
    attrs[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "").trim();
  }
  return attrs;
}

function serializeOpenTag(tag: string, attrs: AttrMap): string {
  const safe: string[] = [];
  if (tag === "a") {
    const href = attrs.href;
    if (!href || !isSafeHref(href)) {
      // Drop unsafe links — keep inner text by emitting a span wrapper instead.
      return "<span>";
    }
    safe.push(`href="${href.replace(/"/g, "&quot;")}"`);
    safe.push('rel="noopener noreferrer"');
    safe.push('target="_blank"');
  } else {
    if (attrs.style) {
      const style = sanitizeStyle(attrs.style);
      if (style) safe.push(`style="${style}"`);
    }
    if (attrs.class) {
      const cls = attrs.class.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
      if (cls) safe.push(`class="${cls}"`);
    }
  }
  return safe.length ? `<${tag} ${safe.join(" ")}>` : `<${tag}>`;
}

type Token =
  | { kind: "text"; value: string }
  | { kind: "open"; tag: string; attrs: AttrMap }
  | { kind: "close"; tag: string }
  | { kind: "void"; tag: string; attrs: AttrMap };

/**
 * Minimal HTML tokenizer — splits into text / open / close / void tokens.
 * Does not execute HTML; rebuilds from allowlist only.
 */
function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < html.length) {
    if (html[i] !== "<") {
      const next = html.indexOf("<", i);
      const end = next === -1 ? html.length : next;
      const text = html.slice(i, end);
      if (text) tokens.push({ kind: "text", value: text });
      i = end;
      continue;
    }

    // Comment
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }

    const close = html.indexOf(">", i + 1);
    if (close === -1) {
      // Trailing garbage
      break;
    }
    const rawTag = html.slice(i + 1, close).trim();
    i = close + 1;
    if (!rawTag) continue;

    const isClose = rawTag.startsWith("/");
    const body = isClose ? rawTag.slice(1).trim() : rawTag;
    const selfClosing = !isClose && body.endsWith("/");
    const core = selfClosing ? body.slice(0, -1).trim() : body;
    const space = core.search(/[\s/]/);
    const tagName = (space === -1 ? core : core.slice(0, space)).toLowerCase();
    const attrRaw = space === -1 ? "" : core.slice(space);

    if (!/^[a-z][a-z0-9]*$/.test(tagName)) continue;

    // Drop entire script/style blocks including content until matching close.
    if (!isClose && (tagName === "script" || tagName === "style")) {
      const closeRe = new RegExp(`</${tagName}\\s*>`, "i");
      const rest = html.slice(i);
      const m = closeRe.exec(rest);
      i = m ? i + m.index + m[0].length : html.length;
      continue;
    }

    if (isClose) {
      tokens.push({ kind: "close", tag: tagName });
      continue;
    }

    const attrs = parseAttributes(attrRaw);
    if (VOID_TAGS.has(tagName) || selfClosing) {
      tokens.push({ kind: "void", tag: tagName, attrs });
    } else {
      tokens.push({ kind: "open", tag: tagName, attrs });
    }
  }
  return tokens;
}

/**
 * Sanitize rich-text HTML for seller/commission terms via trusted allowlist parser.
 * Returns empty string when input is empty after strip.
 */
export function sanitizeSellerCommissionTermsHtml(raw: string | null | undefined): string {
  if (raw == null) return "";
  const input = String(raw);
  if (!input.trim()) return "";

  const tokens = tokenize(input);
  const out: string[] = [];
  const stack: string[] = [];

  for (const token of tokens) {
    if (token.kind === "text") {
      // Escape angle brackets that appeared as text after tokenization.
      out.push(token.value.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
      continue;
    }

    if (token.kind === "void") {
      if (!ALLOWED_TAGS.has(token.tag)) continue;
      if (token.tag === "br") out.push("<br>");
      continue;
    }

    if (token.kind === "open") {
      if (!ALLOWED_TAGS.has(token.tag)) continue;
      const open = serializeOpenTag(token.tag, token.attrs);
      // Unsafe <a> becomes <span>
      const emittedTag = open.startsWith("<span>") && token.tag === "a" ? "span" : token.tag;
      out.push(open);
      stack.push(emittedTag);
      continue;
    }

    // close
    if (!ALLOWED_TAGS.has(token.tag) && token.tag !== "span") continue;
    const idx = stack.lastIndexOf(token.tag);
    if (idx === -1 && token.tag === "a") {
      // closing a that was rewritten to span
      const spanIdx = stack.lastIndexOf("span");
      if (spanIdx === -1) continue;
      while (stack.length > spanIdx) {
        const t = stack.pop()!;
        out.push(`</${t}>`);
      }
      continue;
    }
    if (idx === -1) continue;
    while (stack.length > idx) {
      const t = stack.pop()!;
      out.push(`</${t}>`);
    }
  }

  while (stack.length) {
    out.push(`</${stack.pop()}>`);
  }

  return out.join("").trim();
}

/** Plain-text emptiness check after sanitize (ignores tags/whitespace). */
export function sellerCommissionTermsBodyIsEmpty(sanitizedHtml: string): boolean {
  const text = sanitizedHtml
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, " ")
    .replace(/&gt;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0;
}
