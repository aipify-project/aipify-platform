/**
 * Kompis website assistance — typed draft/edit/preview requests.
 * Warm guidance only. No independent chatbot. No executable HTML.
 */

import { containsForbiddenWebsiteMarkup } from "@/lib/website-cms/schema";
import type {
  WebsitePageKompisAssistRequest,
  WebsitePageKompisAssistResult,
} from "./types";

const ACTION_MESSAGE_KEYS = {
  draft_section: "websitePageStudio.kompis.draftPrepared",
  edit_copy: "websitePageStudio.kompis.editPrepared",
  suggest_seo: "websitePageStudio.kompis.seoPrepared",
  prepare_preview: "websitePageStudio.kompis.previewReady",
  request_publish_approval: "websitePageStudio.kompis.approvalNeeded",
} as const;

/**
 * Prepare a Kompis-assisted website change. Never auto-publishes.
 * Level 4 prohibited. Publish approval always needs_approval.
 */
export function prepareWebsitePageKompisAssist(
  request: WebsitePageKompisAssistRequest,
): WebsitePageKompisAssistResult {
  if (request.riskLevel >= 4) {
    return { ok: false, reason: "level_4_prohibited" };
  }
  if (!request.entitlementGranted) {
    return { ok: false, reason: "entitlement_denied" };
  }
  if (containsForbiddenWebsiteMarkup(request.customerIntent)) {
    return { ok: false, reason: "forbidden_markup" };
  }

  const intent = request.customerIntent.trim().slice(0, 500);
  if (!intent) {
    return { ok: false, reason: "fail_closed" };
  }

  switch (request.action) {
    case "draft_section":
      return {
        ok: true,
        action: request.action,
        status: "prepared",
        messageKey: ACTION_MESSAGE_KEYS.draft_section,
        draftPatch: {
          locale: request.locale,
          intro: intent,
        },
      };
    case "edit_copy":
      return {
        ok: true,
        action: request.action,
        status: "prepared",
        messageKey: ACTION_MESSAGE_KEYS.edit_copy,
        draftPatch: {
          locale: request.locale,
          bodyText: intent,
        },
      };
    case "suggest_seo":
      return {
        ok: true,
        action: request.action,
        status: "prepared",
        messageKey: ACTION_MESSAGE_KEYS.suggest_seo,
        draftPatch: {
          locale: request.locale,
          seo: {
            title: intent.slice(0, 60),
            metaDescription: intent.slice(0, 160),
            canonicalPath: "/",
            noindex: true,
          },
        },
      };
    case "prepare_preview":
      return {
        ok: true,
        action: request.action,
        status: "preview_ready",
        messageKey: ACTION_MESSAGE_KEYS.prepare_preview,
        draftPatch: null,
      };
    case "request_publish_approval":
      return {
        ok: true,
        action: request.action,
        status: "needs_approval",
        messageKey: ACTION_MESSAGE_KEYS.request_publish_approval,
        draftPatch: null,
      };
    default:
      return { ok: false, reason: "unsupported_action" };
  }
}

/** Warm Norwegian-preferred phrases for UI copy (locale files remain source of truth). */
export const WEBSITE_PAGE_STUDIO_KOMPIS_TONE_HINTS = {
  no: [
    "Trenger du hjelp? Kompis er her for deg",
    "Kompis hjelper deg med å komme i gang",
    "Spør Kompis om hjelp hvis du lurer på noe",
  ],
  en: [
    "Need help? Buddy is here for you",
    "Buddy helps you get started",
    "Ask Buddy if you are unsure about anything",
  ],
} as const;
