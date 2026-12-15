/**
 * Natural-language revisions against an existing Intelligent Page Studio draft.
 * Produces an updated editable document — never publishes.
 */

import { containsForbiddenWebsiteMarkup } from "@/lib/website-cms/schema";
import { sanitizeWebsitePageDocument } from "./schema";
import type { WebsitePageDocument } from "./types";

export type IntelligentRevisionInput = {
  document: WebsitePageDocument;
  customerIntent: string;
  locale?: string;
  entitlementGranted: boolean;
};

export type IntelligentRevisionResult =
  | {
      ok: true;
      document: WebsitePageDocument;
      messageKey: string;
      changedFields: readonly string[];
    }
  | {
      ok: false;
      reason:
        | "entitlement_denied"
        | "forbidden_markup"
        | "intent_required"
        | "revision_failed";
    };

export function reviseIntelligentWebsiteDocument(
  input: IntelligentRevisionInput,
): IntelligentRevisionResult {
  if (!input.entitlementGranted) {
    return { ok: false, reason: "entitlement_denied" };
  }
  const intent = input.customerIntent.trim().slice(0, 4000);
  if (!intent) {
    return { ok: false, reason: "intent_required" };
  }
  if (containsForbiddenWebsiteMarkup(intent)) {
    return { ok: false, reason: "forbidden_markup" };
  }

  const locale = input.locale?.trim() || input.document.defaultLocale;
  const changedFields: string[] = [];
  const locales = input.document.locales.map((variant) => {
    if (variant.locale !== locale) return variant;
    const next = { ...variant };
    if (/\b(headline|title|heading)\b/i.test(intent)) {
      next.headline = intent.replace(/^.*?:\s*/i, "").slice(0, 200) || intent.slice(0, 200);
      changedFields.push("headline");
    } else if (/\b(seo|meta)\b/i.test(intent)) {
      next.seo = {
        ...next.seo,
        title: intent.slice(0, 60),
        metaDescription: intent.slice(0, 160),
        noindex: true,
      };
      changedFields.push("seo");
    } else if (/\b(cta|button)\b/i.test(intent)) {
      next.ctaLabel = intent.replace(/^.*?:\s*/i, "").slice(0, 80) || next.ctaLabel;
      changedFields.push("ctaLabel");
    } else if (/\b(intro|subtitle)\b/i.test(intent)) {
      next.intro = intent.slice(0, 1000);
      changedFields.push("intro");
    } else {
      next.bodyText = intent.slice(0, 8000);
      changedFields.push("bodyText");
    }
    return next;
  });

  const sanitized = sanitizeWebsitePageDocument({
    ...input.document,
    locales,
    revision: input.document.revision + 1,
    updatedAtIso: new Date().toISOString(),
  });
  if (!sanitized.ok) {
    return { ok: false, reason: "revision_failed" };
  }

  return {
    ok: true,
    document: sanitized.document,
    messageKey: "websitePageStudio.intelligent.revisionPrepared",
    changedFields: changedFields.length ? changedFields : ["bodyText"],
  };
}
