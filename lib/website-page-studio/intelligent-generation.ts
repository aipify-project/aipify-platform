/**
 * Intelligent Page Studio — natural-language → structured website plan → editable documents.
 * Generates real Page Studio documents (not recommendations-only).
 * Private Business DNA may inform tone; never copies private knowledge into public content.
 */

import { containsForbiddenWebsiteMarkup } from "@/lib/website-cms/schema";
import {
  defaultPageStudioDesign,
  sanitizePageStudioDesign,
  type PageStudioDesignSettings,
  type PageStudioTemplateId,
} from "@/lib/sales-partner-commercial-product/page-studio-design";
import { createWebsitePageDraft } from "./lifecycle";
import { projectWebsitePageBrandTokens } from "./design-tokens";
import { adaptWebsitePageDocumentToCmsDrafts } from "./cms-adapter";
import {
  WEBSITE_PAGE_KINDS,
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  type WebsitePageDocument,
  type WebsitePageKind,
  type WebsitePageLocaleVariant,
} from "./types";
import { defaultSectionsForKind, sanitizeWebsitePageDocument } from "./schema";

export type IntelligentWebsitePlanPage = {
  kind: WebsitePageKind;
  path: string;
  title: string;
  purpose: string;
};

export type IntelligentWebsitePlan = {
  schemaVersion: typeof WEBSITE_PAGE_STUDIO_SCHEMA_VERSION;
  organizationId: string;
  businessName: string;
  summary: string;
  defaultLocale: string;
  locales: readonly string[];
  templateId: PageStudioTemplateId;
  navigation: readonly { label: string; path: string }[];
  pages: readonly IntelligentWebsitePlanPage[];
  capabilityLinks: {
    bookingPath: string | null;
    productPath: string | null;
    checkoutPath: string | null;
    connectPath: string | null;
  };
  aipifyFooterRequired: true;
  publicContentOnly: true;
};

export type IntelligentGenerationInput = {
  organizationId: string;
  actorId: string;
  customerIntent: string;
  defaultLocale?: string;
  locales?: readonly string[];
  entitlementGranted: boolean;
  /** Public brand / approved marketing facts only — never private DNA payloads. */
  publicBrandHints?: {
    businessName?: string;
    industryHint?: string;
    toneHint?: string;
  };
  /** Licensed + operational capability paths (relative only). */
  capabilityPaths?: {
    bookingPath?: string | null;
    productPath?: string | null;
    checkoutPath?: string | null;
    connectPath?: string | null;
  };
};

export type IntelligentGenerationResult =
  | {
      ok: true;
      plan: IntelligentWebsitePlan;
      documents: WebsitePageDocument[];
      cmsDraftsReady: true;
      studioOpenPath: string;
      messageKey: string;
    }
  | {
      ok: false;
      reason:
        | "entitlement_denied"
        | "forbidden_markup"
        | "intent_required"
        | "organization_required"
        | "locale_required"
        | "generation_failed";
    };

const TEMPLATE_CUES: Array<{ re: RegExp; templateId: PageStudioTemplateId }> = [
  { re: /\b(luxury|premium|exclusive)\b/i, templateId: "luxury" },
  { re: /\b(shop|store|commerce|product|checkout)\b/i, templateId: "commerce" },
  { re: /\b(creative|studio|design|art)\b/i, templateId: "creative" },
  { re: /\b(nordic|scandinav|calm|minimal)\b/i, templateId: "nordic" },
  { re: /\b(modern|startup|saas)\b/i, templateId: "modern" },
];

function detectTemplate(intent: string): PageStudioTemplateId {
  for (const cue of TEMPLATE_CUES) {
    if (cue.re.test(intent)) return cue.templateId;
  }
  return "corporate";
}

function detectKinds(intent: string): WebsitePageKind[] {
  const kinds: WebsitePageKind[] = ["website_home"];
  if (/\b(product|shop|catalog|store)\b/i.test(intent)) kinds.push("product");
  if (/\b(book|booking|appointment|calendar)\b/i.test(intent)) kinds.push("booking");
  if (/\b(recruit|seller|partner|join|career)\b/i.test(intent)) kinds.push("recruitment");
  if (/\b(landing|campaign|promo)\b/i.test(intent) && !kinds.includes("landing")) {
    kinds.push("landing");
  }
  if (kinds.length === 1) kinds.push("landing");
  return kinds.filter((k) => (WEBSITE_PAGE_KINDS as readonly string[]).includes(k));
}

function pathForKind(kind: WebsitePageKind): string {
  switch (kind) {
    case "website_home":
      return "/";
    case "landing":
      return "/welcome";
    case "product":
      return "/products";
    case "booking":
      return "/book";
    case "recruitment":
      return "/join";
    default:
      return "/page";
  }
}

function titleForKind(kind: WebsitePageKind, businessName: string): string {
  switch (kind) {
    case "website_home":
      return businessName;
    case "landing":
      return `${businessName} — Welcome`;
    case "product":
      return `${businessName} — Products`;
    case "booking":
      return `${businessName} — Book`;
    case "recruitment":
      return `${businessName} — Join`;
    default:
      return businessName;
  }
}

function extractBusinessName(
  intent: string,
  hints?: IntelligentGenerationInput["publicBrandHints"],
): string {
  if (hints?.businessName?.trim()) return hints.businessName.trim().slice(0, 80);
  const named = intent.match(
    /\b(?:for|called|named)\s+([A-ZÆØÅ][\wÆØÅæøå&'.-]{1,40}(?:\s+[A-ZÆØÅ][\wÆØÅæøå&'.-]{1,40}){0,3})/,
  );
  if (named?.[1]) return named[1].trim().slice(0, 80);
  return "Your business";
}

function slugifySegment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function buildLocaleVariant(input: {
  locale: string;
  businessName: string;
  intent: string;
  kind: WebsitePageKind;
  path: string;
  industryHint?: string;
  toneHint?: string;
}): WebsitePageLocaleVariant {
  const tone = input.toneHint?.trim() || "clear and welcoming";
  const industry = input.industryHint?.trim() || "business";
  const headline =
    input.kind === "website_home"
      ? `Welcome to ${input.businessName}`
      : titleForKind(input.kind, input.businessName);
  const intro = `${input.businessName} helps customers with ${industry}. ${tone} experience prepared from your request.`;
  const bodyText = input.intent.slice(0, 1200);
  const ctaLabel =
    input.kind === "booking"
      ? "Book now"
      : input.kind === "product"
        ? "View products"
        : input.kind === "recruitment"
          ? "Apply now"
          : "Get started";
  return {
    locale: input.locale,
    headline: headline.slice(0, 200),
    intro: intro.slice(0, 1000),
    bodyText,
    ctaLabel: ctaLabel.slice(0, 80),
    seo: {
      title: headline.slice(0, 120),
      metaDescription: intro.slice(0, 320),
      canonicalPath: input.path,
      noindex: true,
    },
  };
}

function designForTemplate(templateId: PageStudioTemplateId): PageStudioDesignSettings {
  return sanitizePageStudioDesign({
    ...defaultPageStudioDesign(),
    templateId,
  });
}

/**
 * Build a structured website plan and editable Page Studio documents from natural language.
 */
export function generateIntelligentWebsiteFromIntent(
  input: IntelligentGenerationInput,
): IntelligentGenerationResult {
  if (!input.entitlementGranted) {
    return { ok: false, reason: "entitlement_denied" };
  }
  const organizationId = input.organizationId.trim();
  if (!organizationId) {
    return { ok: false, reason: "organization_required" };
  }
  const intent = input.customerIntent.trim().slice(0, 4000);
  if (!intent) {
    return { ok: false, reason: "intent_required" };
  }
  if (containsForbiddenWebsiteMarkup(intent)) {
    return { ok: false, reason: "forbidden_markup" };
  }

  const defaultLocale = (input.defaultLocale?.trim() || "").slice(0, 12);
  if (!defaultLocale) {
    return { ok: false, reason: "locale_required" };
  }
  const locales = (
    input.locales?.length ? [...input.locales] : [defaultLocale]
  )
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6);
  if (!locales.includes(defaultLocale)) locales.unshift(defaultLocale);

  const businessName = extractBusinessName(intent, input.publicBrandHints);
  const templateId = detectTemplate(intent);
  const kinds = detectKinds(intent);
  const design = designForTemplate(templateId);
  const capabilityLinks = {
    bookingPath: input.capabilityPaths?.bookingPath?.startsWith("/")
      ? input.capabilityPaths.bookingPath
      : null,
    productPath: input.capabilityPaths?.productPath?.startsWith("/")
      ? input.capabilityPaths.productPath
      : null,
    checkoutPath: input.capabilityPaths?.checkoutPath?.startsWith("/")
      ? input.capabilityPaths.checkoutPath
      : null,
    connectPath: input.capabilityPaths?.connectPath?.startsWith("/")
      ? input.capabilityPaths.connectPath
      : null,
  };

  const planPages: IntelligentWebsitePlanPage[] = kinds.map((kind) => {
    const base = pathForKind(kind);
    const path =
      kind === "website_home"
        ? "/"
        : `/${slugifySegment(businessName)}${base === "/" ? "" : base}`.replace(
            /\/+/g,
            "/",
          );
    return {
      kind,
      path: path === "" ? "/" : path,
      title: titleForKind(kind, businessName),
      purpose: `Editable ${kind} page for ${businessName}`,
    };
  });

  const navigation = planPages.map((p) => ({
    label: p.title,
    path: p.path,
  }));

  const plan: IntelligentWebsitePlan = {
    schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
    organizationId,
    businessName,
    summary: intent.slice(0, 500),
    defaultLocale,
    locales,
    templateId,
    navigation,
    pages: planPages,
    capabilityLinks,
    aipifyFooterRequired: true,
    publicContentOnly: true,
  };

  const documents: WebsitePageDocument[] = [];
  for (const page of planPages) {
    const localesPayload = locales.map((locale) =>
      buildLocaleVariant({
        locale,
        businessName,
        intent,
        kind: page.kind,
        path: page.path,
        industryHint: input.publicBrandHints?.industryHint,
        toneHint: input.publicBrandHints?.toneHint,
      }),
    );

    const draft = createWebsitePageDraft({
      organizationId,
      kind: page.kind,
      path: page.path,
      defaultLocale,
      locales: localesPayload,
      sections: defaultSectionsForKind(page.kind),
      design,
      media: [],
      revision: 0,
    });
    if (!draft.ok) {
      return { ok: false, reason: "generation_failed" };
    }

    // Embed capability link refs into first locale intro when licensed paths exist.
    const doc = draft.document;
    if (page.kind === "booking" && capabilityLinks.bookingPath) {
      const patched = sanitizeWebsitePageDocument({
        ...doc,
        locales: doc.locales.map((v, i) =>
          i === 0
            ? {
                ...v,
                ctaLabel: "Book now",
                bodyText: `${v.bodyText}\n\nBooking: ${capabilityLinks.bookingPath}`,
              }
            : v,
        ),
      });
      if (patched.ok) documents.push(patched.document);
      else documents.push(doc);
    } else if (page.kind === "product" && capabilityLinks.productPath) {
      const patched = sanitizeWebsitePageDocument({
        ...doc,
        locales: doc.locales.map((v, i) =>
          i === 0
            ? {
                ...v,
                bodyText: `${v.bodyText}\n\nProducts: ${capabilityLinks.productPath}`,
              }
            : v,
        ),
      });
      if (patched.ok) documents.push(patched.document);
      else documents.push(doc);
    } else {
      documents.push(doc);
    }
  }

  if (documents.length === 0) {
    return { ok: false, reason: "generation_failed" };
  }

  // Validate CMS adapter path for every document (draft payloads ready to persist).
  for (const document of documents) {
    const adapted = adaptWebsitePageDocumentToCmsDrafts(document);
    if (!adapted.ok) {
      return { ok: false, reason: "generation_failed" };
    }
    // Ensure brand tokens project without throwing.
    projectWebsitePageBrandTokens(document.design);
  }

  const primaryId = documents[0]?.pageId ?? "page";
  return {
    ok: true,
    plan,
    documents,
    cmsDraftsReady: true,
    studioOpenPath: `/app/website/page-studio?pageId=${encodeURIComponent(primaryId)}`,
    messageKey: "websitePageStudio.intelligent.draftBuilt",
  };
}
