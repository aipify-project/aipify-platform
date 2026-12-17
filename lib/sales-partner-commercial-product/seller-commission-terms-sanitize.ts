/**
 * Trusted server-side HTML sanitization for company seller commission terms.
 * Uses a character-level HTML tokenizer + allowlist rebuild — not regex-only
 * strip of the whole document. Core SQL re-sanitizes on save/publish as well.
 * Documents are not a calculation engine.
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

const ALLOWED_ATTRS = new Set(["href", "target", "rel", "style", "class"]);

const SAFE_STYLE =
  /^(?:text-align\s*:\s*(?:left|right|center|justify)\s*;?\s*)+$/i;

type Attr = { name: string; value: string };

type Token =
  | { kind: "text"; value: string }
  | { kind: "comment" }
  | { kind: "doctype" }
  | { kind: "open"; tag: string; attrs: Attr[]; selfClosing: boolean }
  | { kind: "close"; tag: string };

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
    return false;
  }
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

function parseAttrs(raw: string): Attr[] {
  const attrs: Attr[] = [];
  let i = 0;
  const s = raw;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i]!)) i += 1;
    if (i >= s.length) break;
    const nameStart = i;
    while (i < s.length && /[a-zA-Z0-9_:-]/.test(s[i]!)) i += 1;
    if (i === nameStart) {
      i += 1;
      continue;
    }
    const name = s.slice(nameStart, i).toLowerCase();
    while (i < s.length && /\s/.test(s[i]!)) i += 1;
    let value = "";
    if (s[i] === "=") {
      i += 1;
      while (i < s.length && /\s/.test(s[i]!)) i += 1;
      if (s[i] === '"' || s[i] === "'") {
        const quote = s[i]!;
        i += 1;
        const valueStart = i;
        while (i < s.length && s[i] !== quote) i += 1;
        value = s.slice(valueStart, i);
        if (s[i] === quote) i += 1;
      } else {
        const valueStart = i;
        while (i < s.length && !/\s/.test(s[i]!) && s[i] !== ">") i += 1;
        value = s.slice(valueStart, i);
      }
    }
    attrs.push({ name, value: decodeEntities(value) });
  }
  return attrs;
}

/**
 * Tokenize HTML without relying on a single document-wide regex.
 * Comments and script/style bodies are consumed as opaque runs and dropped.
 */
function tokenizeHtml(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = input;
  while (i < s.length) {
    if (s[i] !== "<") {
      const start = i;
      while (i < s.length && s[i] !== "<") i += 1;
      tokens.push({ kind: "text", value: s.slice(start, i) });
      continue;
    }

    // Comment
    if (s.startsWith("<!--", i)) {
      i += 4;
      while (i < s.length && !s.startsWith("-->", i)) i += 1;
      if (s.startsWith("-->", i)) i += 3;
      tokens.push({ kind: "comment" });
      continue;
    }

    // Doctype / processing
    if (s.startsWith("<!", i) || s.startsWith("<?", i)) {
      i += 2;
      while (i < s.length && s[i] !== ">") i += 1;
      if (s[i] === ">") i += 1;
      tokens.push({ kind: "doctype" });
      continue;
    }

    // Close tag
    if (s.startsWith("</", i)) {
      i += 2;
      while (i < s.length && /\s/.test(s[i]!)) i += 1;
      const nameStart = i;
      while (i < s.length && /[a-zA-Z0-9]/.test(s[i]!)) i += 1;
      const tag = s.slice(nameStart, i).toLowerCase();
      while (i < s.length && s[i] !== ">") i += 1;
      if (s[i] === ">") i += 1;
      tokens.push({ kind: "close", tag });
      continue;
    }

    // Open tag
    i += 1;
    while (i < s.length && /\s/.test(s[i]!)) i += 1;
    const nameStart = i;
    while (i < s.length && /[a-zA-Z0-9]/.test(s[i]!)) i += 1;
    const tag = s.slice(nameStart, i).toLowerCase();
    const attrStart = i;
    let selfClosing = false;
    while (i < s.length) {
      if (s[i] === '"' || s[i] === "'") {
        const q = s[i]!;
        i += 1;
        while (i < s.length && s[i] !== q) i += 1;
        if (s[i] === q) i += 1;
        continue;
      }
      if (s[i] === ">") break;
      if (s[i] === "/" && s[i + 1] === ">") {
        selfClosing = true;
        break;
      }
      i += 1;
    }
    const attrRaw = s.slice(attrStart, i);
    if (s[i] === "/") i += 1;
    if (s[i] === ">") i += 1;

    // Consume opaque bodies for script/style so nested markup is not re-tokenized.
    if (tag === "script" || tag === "style") {
      const close = `</${tag}`;
      while (i < s.length) {
        const idx = s.toLowerCase().indexOf(close, i);
        if (idx < 0) {
          i = s.length;
          break;
        }
        i = idx + close.length;
        while (i < s.length && s[i] !== ">") i += 1;
        if (s[i] === ">") i += 1;
        break;
      }
      continue;
    }

    tokens.push({
      kind: "open",
      tag,
      attrs: parseAttrs(attrRaw),
      selfClosing: selfClosing || VOID_TAGS.has(tag),
    });
  }
  return tokens;
}

function serializeOpen(tag: string, attrs: Attr[]): string {
  const safeAttrs: string[] = [];
  let href: string | null = null;

  for (const attr of attrs) {
    if (attr.name.startsWith("on")) continue;
    if (!ALLOWED_ATTRS.has(attr.name)) continue;
    if (attr.name === "href") {
      if (!isSafeHref(attr.value)) continue;
      href = attr.value.trim();
      continue;
    }
    if (attr.name === "target" || attr.name === "rel") continue;
    if (attr.name === "style") {
      const style = sanitizeStyle(attr.value);
      if (style) safeAttrs.push(`style="${escapeAttr(style)}"`);
      continue;
    }
    if (attr.name === "class") {
      const cls = attr.value.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
      if (cls) safeAttrs.push(`class="${escapeAttr(cls)}"`);
    }
  }

  if (href) {
    safeAttrs.push(`href="${escapeAttr(href)}"`);
    safeAttrs.push('rel="noopener noreferrer"');
    safeAttrs.push('target="_blank"');
  }

  return safeAttrs.length ? `<${tag} ${safeAttrs.join(" ")}>` : `<${tag}>`;
}

/**
 * Sanitize rich-text HTML for seller/commission terms.
 * Rebuilds from an allowlisted token stream (trusted path for APP + Core callers).
 */
export function sanitizeSellerCommissionTermsHtml(raw: string | null | undefined): string {
  if (raw == null) return "";
  const input = String(raw);
  if (!input.trim()) return "";

  const tokens = tokenizeHtml(input);
  const openStack: string[] = [];
  const out: string[] = [];

  for (const token of tokens) {
    if (token.kind === "comment" || token.kind === "doctype") continue;
    if (token.kind === "text") {
      out.push(escapeText(token.value));
      continue;
    }
    if (token.kind === "open") {
      if (!ALLOWED_TAGS.has(token.tag)) continue;
      out.push(serializeOpen(token.tag, token.attrs));
      if (!token.selfClosing && !VOID_TAGS.has(token.tag)) {
        openStack.push(token.tag);
      }
      continue;
    }
    if (token.kind === "close") {
      if (!ALLOWED_TAGS.has(token.tag) || VOID_TAGS.has(token.tag)) continue;
      const idx = openStack.lastIndexOf(token.tag);
      if (idx < 0) continue;
      while (openStack.length > idx) {
        const closing = openStack.pop()!;
        out.push(`</${closing}>`);
      }
    }
  }

  while (openStack.length) {
    out.push(`</${openStack.pop()!}>`);
  }

  return out.join("").trim();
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
