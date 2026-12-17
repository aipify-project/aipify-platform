/**
 * Server-safe rich text sanitizer for seller commission terms.
 * Allowlist only — strips scripts, event handlers, and unsafe URLs.
 * Feature owner: CUSTOMER APP (Agent 7) · Core persistence: Agent 1.
 */

const ALLOWED_TAGS = new Set([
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
  "h1",
  "h2",
  "h3",
  "h4",
  "a",
  "div",
  "span",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "rel", "target"]),
  div: new Set(["style"]),
  p: new Set(["style"]),
  h1: new Set(["style"]),
  h2: new Set(["style"]),
  h3: new Set(["style"]),
  h4: new Set(["style"]),
  span: new Set(["style"]),
};

const ALLOWED_STYLE_PROPS = new Set(["text-align"]);

function isSafeHref(href: string): boolean {
  const value = href.trim().toLowerCase();
  if (!value) return false;
  if (value.startsWith("#")) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  return value.startsWith("https://") || value.startsWith("mailto:");
}

function sanitizeStyle(raw: string | null): string | null {
  if (!raw) return null;
  const parts: string[] = [];
  for (const decl of raw.split(";")) {
    const [propRaw, ...rest] = decl.split(":");
    if (!propRaw || rest.length === 0) continue;
    const prop = propRaw.trim().toLowerCase();
    const val = rest.join(":").trim().toLowerCase();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (prop === "text-align" && ["left", "center", "right", "justify"].includes(val)) {
      parts.push(`text-align:${val}`);
    }
  }
  return parts.length ? parts.join(";") : null;
}

/**
 * Sanitize HTML for seller commission terms.
 * Prefer DOMParser in browser / jsdom environments; Node API routes use a
 * conservative regex fallback that still strips scripts and event handlers.
 */
export function sanitizeSellerCommissionTermsHtml(input: string): string {
  const raw = typeof input === "string" ? input : "";
  if (!raw.trim()) return "";

  if (typeof DOMParser !== "undefined") {
    return sanitizeWithDomParser(raw);
  }
  return sanitizeWithRegexFallback(raw);
}

function sanitizeWithDomParser(raw: string): string {
  const doc = new DOMParser().parseFromString(`<div id="root">${raw}</div>`, "text/html");
  const root = doc.getElementById("root");
  if (!root) return "";
  walk(root);
  return root.innerHTML;
}

function walk(node: Element): void {
  const children = [...node.children];
  for (const child of children) {
    const tag = child.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      child.replaceWith(...Array.from(child.childNodes));
      continue;
    }
    const allowed = ALLOWED_ATTRS[tag] ?? new Set<string>();
    for (const attr of [...child.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc") {
        child.removeAttribute(attr.name);
        continue;
      }
      if (!allowed.has(name)) {
        child.removeAttribute(attr.name);
        continue;
      }
      if (name === "href" && !isSafeHref(attr.value)) {
        child.removeAttribute(attr.name);
        continue;
      }
      if (name === "target" && attr.value !== "_blank") {
        child.removeAttribute(attr.name);
        continue;
      }
      if (name === "rel") {
        child.setAttribute("rel", "noopener noreferrer");
      }
      if (name === "style") {
        const cleaned = sanitizeStyle(attr.value);
        if (cleaned) child.setAttribute("style", cleaned);
        else child.removeAttribute("style");
      }
    }
    if (tag === "a" && child.getAttribute("target") === "_blank") {
      child.setAttribute("rel", "noopener noreferrer");
    }
    walk(child);
  }
}

function sanitizeWithRegexFallback(raw: string): string {
  let html = raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  html = html.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (full, tagRaw: string, attrsRaw: string) => {
    const tag = tagRaw.toLowerCase();
    const closing = full.startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (closing) return `</${tag}>`;
    if (tag === "br") return "<br />";

    const allowed = ALLOWED_ATTRS[tag] ?? new Set<string>();
    const kept: string[] = [];
    const attrRe = /([a-zA-Z_:.-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(attrsRaw))) {
      const name = match[1].toLowerCase();
      const value = match[3] ?? match[4] ?? match[5] ?? "";
      if (!allowed.has(name)) continue;
      if (name === "href" && !isSafeHref(value)) continue;
      if (name === "style") {
        const cleaned = sanitizeStyle(value);
        if (cleaned) kept.push(`style="${cleaned}"`);
        continue;
      }
      if (name === "target" && value !== "_blank") continue;
      if (name === "rel") {
        kept.push('rel="noopener noreferrer"');
        continue;
      }
      kept.push(`${name}="${value.replace(/"/g, "&quot;")}"`);
    }
    if (tag === "a" && kept.some((k) => k.startsWith("target="))) {
      if (!kept.some((k) => k.startsWith("rel="))) kept.push('rel="noopener noreferrer"');
    }
    return kept.length ? `<${tag} ${kept.join(" ")}>` : `<${tag}>`;
  });

  return html;
}
