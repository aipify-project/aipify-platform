/**
 * Trusted allowlist sanitization for company seller commission terms HTML.
 * Prefer a real HTML tree walk (DOMParser in browser; token tree in Node).
 * Regex-only stripping is not authoritative — Core SQL also re-sanitizes.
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

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "rel", "target"]),
  div: new Set(["style", "class"]),
  p: new Set(["style", "class"]),
  h1: new Set(["style", "class"]),
  h2: new Set(["style", "class"]),
  h3: new Set(["style", "class"]),
  h4: new Set(["style", "class"]),
  span: new Set(["style", "class"]),
  blockquote: new Set(["style", "class"]),
};

const ALLOWED_STYLE_PROPS = new Set(["text-align"]);

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function isSafeHref(href: string): boolean {
  const value = href.trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  if (lower.startsWith("#")) return true;
  if (lower.startsWith("https://")) return true;
  if (lower.startsWith("mailto:") && !lower.includes("javascript:")) return true;
  if (lower.startsWith("/") && !lower.startsWith("//")) return true;
  return false;
}

function sanitizeStyle(raw: string | null | undefined): string | null {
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

function sanitizeClass(raw: string): string | null {
  const cls = raw.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
  return cls || null;
}

type AttrMap = Record<string, string>;

type HtmlNode =
  | { kind: "text"; value: string }
  | { kind: "element"; tag: string; attrs: AttrMap; children: HtmlNode[] };

function parseAttrs(raw: string): AttrMap {
  const attrs: AttrMap = {};
  const attrRe =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(raw)) != null) {
    const name = match[1].toLowerCase();
    attrs[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attrs;
}

/**
 * Minimal HTML tokenizer → tree. Not a full HTML5 parser, but walks a real
 * node tree (open/close tags + text) instead of regex-rewriting the document.
 */
function parseHtmlTree(input: string): HtmlNode[] {
  const root: HtmlNode[] = [];
  const stack: Array<{ tag: string; attrs: AttrMap; children: HtmlNode[] }> = [];
  let i = 0;
  const push = (node: HtmlNode) => {
    if (stack.length) stack[stack.length - 1].children.push(node);
    else root.push(node);
  };

  while (i < input.length) {
    if (input[i] === "<") {
      const close = input.indexOf(">", i + 1);
      if (close === -1) {
        push({ kind: "text", value: input.slice(i) });
        break;
      }
      const raw = input.slice(i + 1, close).trim();
      i = close + 1;
      if (!raw || raw.startsWith("!") || raw.startsWith("?")) continue;
      if (raw.startsWith("/")) {
        const tag = raw.slice(1).trim().toLowerCase().split(/\s+/)[0] ?? "";
        while (stack.length) {
          const top = stack.pop()!;
          const node: HtmlNode = {
            kind: "element",
            tag: top.tag,
            attrs: top.attrs,
            children: top.children,
          };
          push(node);
          if (top.tag === tag) break;
        }
        continue;
      }
      const selfClosing = raw.endsWith("/");
      const body = selfClosing ? raw.slice(0, -1).trim() : raw;
      const space = body.search(/\s/);
      const tag = (space === -1 ? body : body.slice(0, space)).toLowerCase();
      const attrs = space === -1 ? {} : parseAttrs(body.slice(space));
      if (VOID_TAGS.has(tag) || selfClosing) {
        push({ kind: "element", tag, attrs, children: [] });
      } else {
        stack.push({ tag, attrs, children: [] });
      }
      continue;
    }
    const next = input.indexOf("<", i);
    const text = next === -1 ? input.slice(i) : input.slice(i, next);
    i = next === -1 ? input.length : next;
    if (text) push({ kind: "text", value: text });
  }

  while (stack.length) {
    const top = stack.pop()!;
    push({
      kind: "element",
      tag: top.tag,
      attrs: top.attrs,
      children: top.children,
    });
  }
  return root;
}

function filterAttrs(tag: string, attrs: AttrMap): AttrMap {
  const allowed = ALLOWED_ATTRS[tag] ?? new Set<string>();
  const out: AttrMap = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith("on") || name === "srcdoc") continue;
    if (!allowed.has(name)) continue;
    if (name === "href") {
      if (!isSafeHref(value)) continue;
      out.href = value.trim();
      out.rel = "noopener noreferrer";
      out.target = "_blank";
      continue;
    }
    if (name === "target") {
      if (value === "_blank") out.target = "_blank";
      continue;
    }
    if (name === "rel") continue;
    if (name === "style") {
      const style = sanitizeStyle(value);
      if (style) out.style = style;
      continue;
    }
    if (name === "class") {
      const cls = sanitizeClass(value);
      if (cls) out.class = cls;
      continue;
    }
    if (name === "title") {
      out.title = value.replace(/[<>]/g, "").trim();
    }
  }
  return out;
}

function serializeNodes(nodes: HtmlNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.kind === "text") {
      out += node.value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
      continue;
    }
    if (!ALLOWED_TAGS.has(node.tag)) {
      out += serializeNodes(node.children);
      continue;
    }
    const attrs = filterAttrs(node.tag, node.attrs);
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
      .join("");
    if (VOID_TAGS.has(node.tag)) {
      out += `<${node.tag}${attrStr}>`;
      continue;
    }
    out += `<${node.tag}${attrStr}>${serializeNodes(node.children)}</${node.tag}>`;
  }
  return out;
}

function sanitizeWithDomParser(raw: string): string {
  const doc = new DOMParser().parseFromString(`<div id="root">${raw}</div>`, "text/html");
  const root = doc.getElementById("root");
  if (!root) return "";
  walkDom(root);
  return root.innerHTML;
}

function walkDom(node: Element): void {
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
      if (name.startsWith("on") || name === "srcdoc" || !allowed.has(name)) {
        child.removeAttribute(attr.name);
        continue;
      }
      if (name === "href") {
        if (!isSafeHref(attr.value)) {
          child.removeAttribute(attr.name);
          continue;
        }
        child.setAttribute("href", attr.value.trim());
        child.setAttribute("rel", "noopener noreferrer");
        child.setAttribute("target", "_blank");
        continue;
      }
      if (name === "style") {
        const style = sanitizeStyle(attr.value);
        if (style) child.setAttribute("style", style);
        else child.removeAttribute("style");
        continue;
      }
      if (name === "class") {
        const cls = sanitizeClass(attr.value);
        if (cls) child.setAttribute("class", cls);
        else child.removeAttribute("class");
      }
    }
    walkDom(child);
  }
}

/**
 * Sanitize rich-text HTML for seller/commission terms.
 * Returns empty string when input is empty after strip.
 */
export function sanitizeSellerCommissionTermsHtml(raw: string | null | undefined): string {
  if (raw == null) return "";
  const input = String(raw);
  if (!input.trim()) return "";

  if (typeof DOMParser !== "undefined") {
    return sanitizeWithDomParser(input).trim();
  }

  // Node / server: token-tree allowlist walk (not regex document rewrite).
  return serializeNodes(parseHtmlTree(input)).trim();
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
