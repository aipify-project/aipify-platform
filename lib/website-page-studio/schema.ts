/**
 * Shared Page Studio V2 section catalogs, SEO and content sanitization.
 * Reuses Website CMS forbidden-markup rules and Page Studio brand templates.
 */

import {
  containsForbiddenWebsiteMarkup,
  validateWebsiteCmsPath,
} from "@/lib/website-cms/schema";
import {
  defaultPageStudioDesign,
  sanitizePageStudioDesign,
} from "@/lib/sales-partner-commercial-product/page-studio-design";
import {
  WEBSITE_PAGE_KINDS,
  WEBSITE_PAGE_SECTION_IDS,
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  type WebsitePageDocument,
  type WebsitePageKind,
  type WebsitePageLocaleVariant,
  type WebsitePageMediaRef,
  type WebsitePageSectionId,
  type WebsitePageSectionState,
  type WebsitePageSeo,
} from "./types";

const REQUIRED_BY_KIND: Record<WebsitePageKind, readonly WebsitePageSectionId[]> = {
  website_home: ["hero", "about", "cta", "footer"],
  landing: ["hero", "cta", "footer"],
  product: ["hero", "products", "cta", "footer"],
  booking: ["hero", "booking", "cta", "footer"],
  recruitment: ["hero", "registration", "footer"],
};

const DEFAULT_VISIBLE_BY_KIND: Record<
  WebsitePageKind,
  ReadonlySet<WebsitePageSectionId>
> = {
  website_home: new Set(["hero", "about", "benefits", "cta", "footer"]),
  landing: new Set(["hero", "benefits", "cta", "footer"]),
  product: new Set(["hero", "products", "cta", "footer"]),
  booking: new Set(["hero", "booking", "howItWorks", "cta", "footer"]),
  recruitment: new Set(["hero", "about", "benefits", "registration", "footer"]),
};

export function isWebsitePageKind(value: unknown): value is WebsitePageKind {
  return (
    typeof value === "string" &&
    (WEBSITE_PAGE_KINDS as readonly string[]).includes(value)
  );
}

export function isWebsitePageSectionId(
  value: unknown,
): value is WebsitePageSectionId {
  return (
    typeof value === "string" &&
    (WEBSITE_PAGE_SECTION_IDS as readonly string[]).includes(value)
  );
}

export function requiredSectionsForKind(
  kind: WebsitePageKind,
): readonly WebsitePageSectionId[] {
  return REQUIRED_BY_KIND[kind];
}

export function defaultSectionsForKind(
  kind: WebsitePageKind,
): WebsitePageSectionState[] {
  const required = new Set(REQUIRED_BY_KIND[kind]);
  const visible = DEFAULT_VISIBLE_BY_KIND[kind];
  return WEBSITE_PAGE_SECTION_IDS.map((id) => ({
    id,
    visible: required.has(id) ? true : visible.has(id),
  }));
}

export function sanitizeSectionsForKind(
  kind: WebsitePageKind,
  input: unknown,
): WebsitePageSectionState[] {
  const required = new Set(REQUIRED_BY_KIND[kind]);
  const defaults = defaultSectionsForKind(kind);
  const seen = new Set<WebsitePageSectionId>();
  const ordered: WebsitePageSectionState[] = [];

  if (Array.isArray(input)) {
    for (const item of input) {
      if (!item || typeof item !== "object") continue;
      const raw = item as { id?: unknown; visible?: unknown };
      if (!isWebsitePageSectionId(raw.id) || seen.has(raw.id)) continue;
      seen.add(raw.id);
      ordered.push({
        id: raw.id,
        visible: required.has(raw.id) ? true : raw.visible !== false,
      });
    }
  }

  for (const fallback of defaults) {
    if (!seen.has(fallback.id)) ordered.push(fallback);
  }
  return ordered;
}

function sanitizeSeo(input: unknown, path: string): WebsitePageSeo {
  const raw =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 120) : "";
  const metaDescription =
    typeof raw.metaDescription === "string"
      ? raw.metaDescription.trim().slice(0, 320)
      : "";
  const canonicalPath =
    typeof raw.canonicalPath === "string" && raw.canonicalPath.startsWith("/")
      ? raw.canonicalPath.trim().slice(0, 200)
      : path;
  return {
    title,
    metaDescription,
    canonicalPath,
    noindex: raw.noindex === true,
  };
}

function sanitizeLocaleVariant(
  input: unknown,
  path: string,
  fallbackLocale: string,
): WebsitePageLocaleVariant | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const locale =
    typeof raw.locale === "string" && raw.locale.trim()
      ? raw.locale.trim()
      : fallbackLocale;
  const fields = {
    headline: typeof raw.headline === "string" ? raw.headline.trim().slice(0, 200) : "",
    intro: typeof raw.intro === "string" ? raw.intro.trim().slice(0, 1000) : "",
    bodyText: typeof raw.bodyText === "string" ? raw.bodyText.trim().slice(0, 8000) : "",
    ctaLabel: typeof raw.ctaLabel === "string" ? raw.ctaLabel.trim().slice(0, 80) : "",
  };
  const joined = Object.values(fields).join(" ");
  if (containsForbiddenWebsiteMarkup(joined)) return null;
  const seo = sanitizeSeo(raw.seo, path);
  if (
    containsForbiddenWebsiteMarkup(
      `${seo.title} ${seo.metaDescription} ${seo.canonicalPath}`,
    )
  ) {
    return null;
  }
  return { locale, ...fields, seo };
}

export function sanitizeMediaRefs(input: unknown): WebsitePageMediaRef[] {
  if (!Array.isArray(input)) return [];
  const out: WebsitePageMediaRef[] = [];
  for (const item of input.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const assetId = typeof raw.assetId === "string" ? raw.assetId.trim() : "";
    const srcPath = typeof raw.srcPath === "string" ? raw.srcPath.trim() : "";
    const altText = typeof raw.altText === "string" ? raw.altText.trim().slice(0, 200) : "";
    if (!assetId || !srcPath.startsWith("/")) continue;
    if (srcPath.includes("://") || srcPath.includes("..")) continue;
    if (containsForbiddenWebsiteMarkup(altText)) continue;
    out.push({ assetId, srcPath, altText });
  }
  return out;
}

export type SanitizeWebsitePageDocumentResult =
  | { ok: true; document: WebsitePageDocument }
  | { ok: false; errorCode: string; detail: string };

/**
 * Sanitize a Page Studio V2 document. Does not write storage.
 * Preserves Aipify footer requirement and tenant organization binding.
 */
export function sanitizeWebsitePageDocument(
  input: unknown,
): SanitizeWebsitePageDocumentResult {
  if (!input || typeof input !== "object") {
    return { ok: false, errorCode: "invalid_document", detail: "Document required." };
  }
  const raw = input as Record<string, unknown>;
  if (!isWebsitePageKind(raw.kind)) {
    return { ok: false, errorCode: "invalid_kind", detail: "Unknown page kind." };
  }
  const pathCheck = validateWebsiteCmsPath(raw.path);
  if (!pathCheck.ok) return pathCheck;

  const organizationId =
    typeof raw.organizationId === "string" ? raw.organizationId.trim() : "";
  if (!organizationId) {
    return {
      ok: false,
      errorCode: "organization_required",
      detail: "Tenant organization is required.",
    };
  }

  const path = String(raw.path).trim();
  const localesRaw = Array.isArray(raw.locales) ? raw.locales : [];
  const storedVariantLocale = localesRaw
    .map((entry) =>
      entry && typeof entry === "object" && typeof (entry as { locale?: unknown }).locale === "string"
        ? String((entry as { locale: string }).locale).trim()
        : "",
    )
    .find(Boolean);
  const defaultLocale =
    typeof raw.defaultLocale === "string" && raw.defaultLocale.trim()
      ? raw.defaultLocale.trim()
      : storedVariantLocale ?? "";
  if (!defaultLocale) {
    return {
      ok: false,
      errorCode: "locale_required",
      detail: "A stored page locale is required.",
    };
  }

  const locales: WebsitePageLocaleVariant[] = [];
  for (const entry of localesRaw) {
    const variant = sanitizeLocaleVariant(entry, path, defaultLocale);
    if (!variant) {
      return {
        ok: false,
        errorCode: "forbidden_markup",
        detail: "Locale content failed sanitization.",
      };
    }
    locales.push(variant);
  }
  if (locales.length === 0) {
    locales.push({
      locale: defaultLocale,
      headline: "",
      intro: "",
      bodyText: "",
      ctaLabel: "",
      seo: sanitizeSeo(null, path),
    });
  }

  const pageId =
    typeof raw.pageId === "string" && raw.pageId.trim()
      ? raw.pageId.trim()
      : `page_${raw.kind}_${Date.now().toString(36)}`;

  const revision =
    typeof raw.revision === "number" && Number.isFinite(raw.revision) && raw.revision >= 0
      ? Math.floor(raw.revision)
      : 0;

  return {
    ok: true,
    document: {
      schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      pageId,
      organizationId,
      kind: raw.kind,
      path,
      defaultLocale,
      locales,
      sections: sanitizeSectionsForKind(raw.kind, raw.sections),
      design: sanitizePageStudioDesign(raw.design ?? defaultPageStudioDesign()),
      media: sanitizeMediaRefs(raw.media),
      aipifyFooterRequired: true,
      revision,
      updatedAtIso:
        typeof raw.updatedAtIso === "string"
          ? raw.updatedAtIso
          : new Date().toISOString(),
    },
  };
}
