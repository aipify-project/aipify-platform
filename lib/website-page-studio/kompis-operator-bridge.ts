/**
 * Bridge: Kompis Operator → Intelligent Page Studio persistence.
 * Feature owner: A4. Never publishes LIVE. Returns native editor deep link + draft IDs.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { generateIntelligentWebsiteFromIntent } from "./intelligent-generation";
import { persistIntelligentWebsiteDocuments } from "./persist";
import { resolvePageStudioEntitlements } from "./entitlements";
import { resolvePageStudioCapabilityLinks } from "./capability-integration";

export type IntelligentStudioOperatorBuildResult =
  | {
      ok: true;
      studioOpenPath: string;
      draftIds: string[];
      pageIds: string[];
      navigationDraftId: string | null;
      pageCount: number;
      livePublicationArmed: false;
    }
  | { ok: false; errorCode: string; detail: string };

/**
 * Execute NL → plan → WebsitePageDocument[] → operator draft persist for Kompis Operator.
 */
export async function runIntelligentPageStudioBuildFromOperator(input: {
  supabase: SupabaseClient;
  organizationId: string;
  actorId: string;
  customerIntent: string;
  defaultLocale?: string;
  locales?: string[];
  activeProductKeys?: Iterable<string> | null;
  runId?: string | null;
}): Promise<IntelligentStudioOperatorBuildResult> {
  const intent = input.customerIntent.trim().slice(0, 2000);
  if (!intent) {
    return { ok: false, errorCode: "intent_required", detail: "Customer intent is required." };
  }
  if (!input.organizationId.trim()) {
    return {
      ok: false,
      errorCode: "organization_required",
      detail: "Tenant organization is required.",
    };
  }
  if (!input.actorId.trim()) {
    return { ok: false, errorCode: "actor_required", detail: "Actor is required." };
  }

  const entitlements = resolvePageStudioEntitlements(input.activeProductKeys ?? null);
  if (!entitlements.entitled) {
    return {
      ok: false,
      errorCode: "entitlement_denied",
      detail: "Kompis Web entitlement is required to build website drafts.",
    };
  }

  const defaultLocale = (input.defaultLocale ?? "").trim();
  if (!defaultLocale) {
    return { ok: false, errorCode: "locale_required", detail: "A stored locale is required." };
  }
  const locales =
    input.locales && input.locales.length > 0
      ? input.locales.filter((l) => typeof l === "string" && l.trim())
      : [defaultLocale];

  const capabilityLinks = resolvePageStudioCapabilityLinks({
    organizationId: input.organizationId,
    entitlements,
    locale: defaultLocale,
  });

  const generated = generateIntelligentWebsiteFromIntent({
    organizationId: input.organizationId,
    actorId: input.actorId,
    customerIntent: intent,
    defaultLocale,
    locales,
    entitlementGranted: true,
    capabilityPaths: {
      bookingPath: capabilityLinks.bookingPath,
      productPath: capabilityLinks.productPath,
      checkoutPath: capabilityLinks.checkoutPath,
      connectPath: capabilityLinks.connectPath,
    },
  });
  if (!generated.ok) {
    return {
      ok: false,
      errorCode: generated.reason,
      detail: "Intelligent Page Studio could not build a draft from this request.",
    };
  }

  const persisted = await persistIntelligentWebsiteDocuments({
    supabase: input.supabase,
    organizationId: input.organizationId,
    plan: generated.plan,
    documents: generated.documents,
    runId: input.runId ?? null,
  });
  if (!persisted.ok) {
    return {
      ok: false,
      errorCode: persisted.errorCode,
      detail: persisted.detail,
    };
  }

  return {
    ok: true,
    studioOpenPath:
      persisted.studioOpenPath || FOUNDATION_NAV_BINDINGS.kompisWebPageStudio,
    draftIds: persisted.drafts.map((d) => d.draftId),
    pageIds: persisted.drafts.map((d) => d.pageId),
    navigationDraftId: persisted.navigationDraftId,
    pageCount: persisted.drafts.length,
    livePublicationArmed: false,
  };
}
