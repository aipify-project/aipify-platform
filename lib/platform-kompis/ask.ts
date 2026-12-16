import { searchPlatformKnowledge } from "@/lib/companion-platform-knowledge/search";
import type { PlatformSearchOptions } from "@/lib/companion-platform-knowledge/types";
import { createEmptyCompanionTenantContext } from "@/lib/companion-runtime/companion-tenant-context";
import { loadCompanionTenantContextLite } from "@/lib/companion-runtime/tenant-context";
import { withAsyncTimeout } from "@/lib/core/async-with-timeout";
import { coerceToCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import type { KompisCatalogProductCard } from "./load-app-catalog-for-ask";
import type { Translator } from "@/lib/i18n/translate";
import type { UserRole } from "@/lib/tenant/types";
import {
  composeFaqMockAnswer,
  loadAuthorizedFaqEvidenceForAsk,
  type FaqEvidenceItem,
} from "./faq-ask-integration";
import {
  resolvePlatformKompisModelRoute,
  type PlatformKompisRouteTask,
} from "./model-routing";
import {
  resolvePlatformKompisPageContext,
  toSafePageContextPayload,
} from "./page-context";
import { attachKompisKnowledgeVideosToAsk } from "@/lib/platform-kompis-knowledge-video/ask-attachment";
import type { KompisKnowledgeVideoRecommendation } from "@/lib/platform-kompis-knowledge-video/recommendation";
import type { KompisKnowledgeVideo } from "@/lib/platform-kompis-knowledge-video/types";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "./persistence";
import type { PlatformKompisScope } from "./scope";
import { sanitizeKompisAnswerText, sanitizeKompisSourceLabel } from "./answer-sanitize";
import {
  adaptPlatformAdminAnswerTerminology,
  buildPlatformAdminGuidanceAnswer,
  detectPlatformAdminGuidanceIntent,
  isPlatformAdminKompisWorkspace,
  looksLikeAppPortalGuidance,
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";
import {
  buildSellerAddressGuidanceAnswer,
  isSellerAddressChangeQuery,
} from "./seller-workspace-guidance";
import {
  resolveKompisNavigationActions,
  workspaceToNavigationSurface,
  type KompisResolvedNavigationAction,
} from "@/lib/kompis-navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildAppDesignPackActivationAnswer,
  buildAppEntitlementProductsAnswer,
  isAppDesignPackActivationQuery,
  isAppEntitlementProductsQuery,
} from "./app-entitlement-products";
import {
  buildAppCommercialDiscoveryAnswer,
  buildAppSellerVsSalesPartnerAnswer,
  isAppCommercialDiscoveryQuery,
  isAppSellerEligibilityQuery,
} from "./app-commercial-intelligence";
import { containsUnresolvedTemplatePlaceholders } from "./answer-sanitize";
import {
  buildPublicCommercialProductAnswer,
  buildPublicKompisWebPricingAnswer,
  buildPublicSellerProgramAnswer,
  isPublicCommercialProductQuery,
  isPublicKompisWebPricingQuery,
  isPublicSellerProgramQuery,
} from "./public-catalog-answers";
import { buildSellerWorkspaceGuidanceAnswer } from "./seller-workspace-guidance";
import {
  buildPublicSellerFollowUpAnswer,
  isContextualFollowUpQuery,
  parseBoundedConversationHistory,
  resolveConversationIntent,
  type KompisConversationTurn,
} from "./conversation-context";

// Live ask uses Core corpus (searchPlatformKnowledge) for all workspaces.
// KEC FAQ evidence (when persistence=true) is Platform Admin / Platform Support
// operator-only — never merged into APP / Growth / Sales / public commercial
// retrieval. Website Kompis and Kompis Bedrift are out of this path entirely.
// See lib/platform-kompis/retrieval-boundary.ts (no client bypass path).

/** Operator workspaces may consume KEC FAQ evidence. Commercial shells do not. */
export function workspaceAllowsKecFaqEvidence(
  workspace: PlatformKompisScope["workspace"],
): boolean {
  return workspace === "platform" || workspace === "support";
}

export type PlatformKompisAskInput = {
  message: string;
  pathname: string;
  scope: PlatformKompisScope;
  userRole: UserRole;
  t: Translator;
  customerAppDict?: Record<string, unknown>;
  task?: PlatformKompisRouteTask;
  allowedProductRefs?: readonly string[];
  allowedPanelRefs?: readonly string[];
  /** Authenticated Supabase client — required for APP entitlement answers. */
  supabase?: SupabaseClient;
  /** Staging/unit harness only — never from client body. */
  forceFaqPersistence?: boolean;
  faqEvidenceLoader?: typeof loadAuthorizedFaqEvidenceForAsk;
  /**
   * Optional authorized video list — server-resolved only.
   * Empty / omitted keeps commercial Core retrieval unchanged.
   */
  knowledgeVideos?: readonly KompisKnowledgeVideo[];
  /**
   * Bounded prior turns from the client session — untrusted.
   * Server validates role/length/count; never uses history as auth or facts.
   */
  conversationHistory?: unknown;
};

export type PlatformKompisAskSource = {
  id: string;
  label: string;
  kind: string;
  /** Verified internal Platform deep link only — never external untrusted URLs. */
  href?: string;
};

export type PlatformKompisAskResult = {
  ok: boolean;
  answer: string;
  sources: PlatformKompisAskSource[];
  /** Verified navigation actions — separate from source citations. */
  actions: KompisResolvedNavigationAction[];
  pageContext: ReturnType<typeof toSafePageContextPayload>;
  modelRoute: ReturnType<typeof resolvePlatformKompisModelRoute>;
  confidence: string | null;
  usedTool: boolean;
  errorCode?: string;
  faqEvidenceCount?: number;
  videoRecommendations?: KompisKnowledgeVideoRecommendation[];
  /** Agent 1 Product Store cards — authorized hrefs only. */
  productCards?: KompisCatalogProductCard[];
};

function resolveAskActions(input: {
  message: string;
  scope: PlatformKompisScope;
  t: Translator;
  actionKeys?: readonly string[];
  /** When explicit keys are provided, skip query matching to avoid duplicate/noisy actions. */
  preferActionKeysOnly?: boolean;
}): KompisResolvedNavigationAction[] {
  const surface = workspaceToNavigationSurface(input.scope.workspace);
  const hasKeys = Boolean(input.actionKeys && input.actionKeys.length > 0);
  const resolved = resolveKompisNavigationActions({
    query: hasKeys && input.preferActionKeysOnly !== false ? undefined : input.message,
    actionKeys: input.actionKeys,
    surface,
    audiences: input.scope.audiences,
    t: input.t,
    limit: 3,
  });
  return resolved.actions;
}

function withoutDuplicateSourceHrefs(
  sources: PlatformKompisAskSource[],
  actions: KompisResolvedNavigationAction[],
): PlatformKompisAskSource[] {
  if (actions.length === 0) return sources;
  const hrefs = new Set(actions.map((action) => action.href));
  return sources.map((source) =>
    source.href && hrefs.has(source.href) ? { ...source, href: undefined } : source,
  );
}

function safeInternalHref(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const href = value.trim();
  if (!href.startsWith("/platform/") && href !== "/platform") return undefined;
  if (href.includes("://") || href.includes("\\")) return undefined;
  return href;
}

function classifyTask(message: string): PlatformKompisRouteTask {
  const q = message.toLowerCase();
  if (/\b(faq|hva betyr|what does|hvor finner|where (is|do)|navigate|meny|menu)\b/i.test(q)) {
    return "faq_lookup";
  }
  if (/\b(analy[sz]e|forklar avvik|explain (the )?variance|revenue|mrr|aggregate)\b/i.test(q)) {
    return "authorized_analysis";
  }
  if (/\b(plan|tool|godkjenn|approve|utkast|draft)\b/i.test(q)) {
    return "tool_planning";
  }
  return "guided_assistance";
}

function getSearchTermsArray(customerApp: Record<string, unknown>, key: string): string[] {
  const parts = key.split(".");
  let current: unknown = customerApp;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return [];
    }
  }
  if (Array.isArray(current)) {
    return current.filter((item): item is string => typeof item === "string");
  }
  if (typeof current === "string") {
    return current
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function mergeFaqWithCoreAnswer(
  faqEvidence: readonly FaqEvidenceItem[],
  coreParts: string[],
  fallbackUnknown: string,
): string {
  const faqAnswer = composeFaqMockAnswer(faqEvidence, "");
  const coreAnswer = coreParts.join("\n\n").trim();
  if (faqAnswer && coreAnswer) {
    return `${faqAnswer}\n\n${coreAnswer}`.trim();
  }
  return faqAnswer || coreAnswer || fallbackUnknown;
}

export async function askPlatformKompis(
  input: PlatformKompisAskInput,
): Promise<PlatformKompisAskResult> {
  const message = input.message.trim();
  const pageContext = resolvePlatformKompisPageContext(input.pathname);
  const task = input.task ?? classifyTask(message);
  const modelRoute = resolvePlatformKompisModelRoute(task);

  if (!message) {
    return {
      ok: false,
      answer: "",
      sources: [],
      actions: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: null,
      usedTool: false,
      errorCode: "empty_message",
    };
  }

  if (scopeBlocksPrivateMemory(input.scope, message)) {
    return {
      ok: true,
      answer: input.t("platform.platformKompis.assistant.privateMemoryBlocked"),
      sources: [],
      actions: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "high",
      usedTool: false,
    };
  }

  if (scopeBlocksUnauthorizedAnalysis(input.scope, task)) {
    return {
      ok: true,
      answer: input.t("platform.platformKompis.assistant.unauthorizedAnalysis"),
      sources: [],
      actions: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "high",
      usedTool: false,
    };
  }

  const platformAdminSurface = isPlatformAdminKompisWorkspace(input.scope.workspace);
  // Prefer the language of the customer's question; UI locale is fallback.
  const answerLocale = resolvePlatformAdminAnswerLocale({
    message,
    uiLocale: input.scope.locale,
  });

  const conversationHistory: KompisConversationTurn[] = parseBoundedConversationHistory(
    input.conversationHistory,
  );
  const conversationIntent = resolveConversationIntent({
    message,
    history: conversationHistory,
    workspace: input.scope.workspace,
    directMatch: null,
  });

  if (platformAdminSurface) {
    let guidanceIntent = detectPlatformAdminGuidanceIntent(message);
    if (!guidanceIntent && conversationIntent.kind === "platform_agreements") {
      guidanceIntent = "customer_agreements_licenses";
    }
    if (guidanceIntent) {
      const guidance = buildPlatformAdminGuidanceAnswer({
        intent: guidanceIntent,
        answerLocale,
        menuLabels:
          guidanceIntent === "customer_agreements_licenses"
            ? {
                salesFinance: input.t("platform.navGroups.billing"),
                agreements: input.t("platform.nav.subscriptions"),
                modules: input.t("platform.navGroups.modules"),
                licenses: input.t("platform.nav.licenses"),
              }
            : guidanceIntent === "seller_commission_rates"
              ? {
                  sellers: input.t("platform.navGroups.sellers"),
                  commissionRates: input.t("platform.nav.sellersCommissionRates"),
                  commissions: input.t("platform.nav.commissions"),
                }
              : undefined,
      });
      const actions = resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: guidance.actionKeys,
        preferActionKeysOnly: true,
      });
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(guidance.answer),
        sources: withoutDuplicateSourceHrefs(guidance.sources, actions),
        actions,
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: "high",
        usedTool: false,
        faqEvidenceCount: 0,
        videoRecommendations: attachKompisKnowledgeVideosToAsk({
          scope: input.scope,
          videos: input.knowledgeVideos ?? [],
          allowedProductRefs: input.allowedProductRefs,
          allowedPanelRefs: input.allowedPanelRefs,
        }),
      };
    }
  }

  // Public aipify.ai — never answer from APP tenant subscription corpus.
  if (input.scope.workspace === "public") {
    const wantPricing =
      isPublicKompisWebPricingQuery(message) || conversationIntent.kind === "public_pricing";
    const wantSeller =
      isPublicSellerProgramQuery(message) || conversationIntent.kind === "public_seller";

    if (wantPricing) {
      const pricing = buildPublicKompisWebPricingAnswer(answerLocale);
      if (pricing) {
        const actions = resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: pricing.actionKeys,
          preferActionKeysOnly: true,
        });
        return {
          ok: true,
          answer: sanitizeKompisAnswerText(pricing.answer),
          sources: [
            {
              id: pricing.sourceId,
              label: sanitizeKompisSourceLabel(
                pricing.sourceLabel,
                input.t("platform.platformKompis.assistant.sources"),
              ),
              kind: "catalog",
            },
          ],
          actions,
          pageContext: toSafePageContextPayload(pageContext),
          modelRoute,
          confidence: pricing.confidence,
          usedTool: false,
          faqEvidenceCount: 0,
          videoRecommendations: attachKompisKnowledgeVideosToAsk({
            scope: input.scope,
            videos: input.knowledgeVideos ?? [],
            allowedProductRefs: input.allowedProductRefs,
            allowedPanelRefs: input.allowedPanelRefs,
          }),
        };
      }
    }

    if (isPublicCommercialProductQuery(message)) {
      const commercial = buildPublicCommercialProductAnswer(message, answerLocale);
      if (commercial) {
        const actions = resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: commercial.actionKeys,
          preferActionKeysOnly: true,
        });
        return {
          ok: true,
          answer: sanitizeKompisAnswerText(commercial.answer),
          sources: [
            {
              id: commercial.sourceId,
              label: sanitizeKompisSourceLabel(
                commercial.sourceLabel,
                input.t("platform.platformKompis.assistant.sources"),
              ),
              kind: "catalog",
            },
          ],
          actions,
          pageContext: toSafePageContextPayload(pageContext),
          modelRoute,
          confidence: commercial.confidence,
          usedTool: false,
          faqEvidenceCount: 0,
          videoRecommendations: attachKompisKnowledgeVideosToAsk({
            scope: input.scope,
            videos: input.knowledgeVideos ?? [],
            allowedProductRefs: input.allowedProductRefs,
            allowedPanelRefs: input.allowedPanelRefs,
          }),
        };
      }
    }
    if (wantSeller) {
      const sellerDirect = isPublicSellerProgramQuery(message);
      const seller = sellerDirect
        ? buildPublicSellerProgramAnswer(answerLocale)
        : (() => {
            const followUp = buildPublicSellerFollowUpAnswer(answerLocale);
            return {
              ok: true as const,
              answer: followUp.answer,
              confidence: "moderate" as const,
              sourceId: "aipify-seller-public",
              sourceLabel: "Aipify Seller",
              actionKeys: followUp.actionKeys,
            };
          })();
      const actions = resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: seller.actionKeys,
        preferActionKeysOnly: true,
      });
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(seller.answer),
        sources: [
          {
            id: seller.sourceId,
            label: sanitizeKompisSourceLabel(
              seller.sourceLabel,
              input.t("platform.platformKompis.assistant.sources"),
            ),
            kind: "catalog",
          },
        ],
        actions,
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: seller.confidence,
        usedTool: false,
        faqEvidenceCount: 0,
        videoRecommendations: attachKompisKnowledgeVideosToAsk({
          scope: input.scope,
          videos: input.knowledgeVideos ?? [],
          allowedProductRefs: input.allowedProductRefs,
          allowedPanelRefs: input.allowedPanelRefs,
        }),
      };
    }
  }

  // Seller profile address — APP Selgerpanel + Growth/Merchant seller shells.
  if (
    isSellerAddressChangeQuery(message) &&
    (input.scope.workspace === "app" ||
      input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner")
  ) {
    const address = buildSellerAddressGuidanceAnswer(answerLocale);
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(address.answer),
      sources: [
        {
          id: address.sourceId,
          label: sanitizeKompisSourceLabel(
            address.sourceLabel,
            input.t("platform.platformKompis.assistant.sources"),
          ),
          kind: "catalog",
        },
      ],
      actions: resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: address.actionKeys,
        preferActionKeysOnly: true,
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: address.confidence,
      usedTool: false,
      faqEvidenceCount: 0,
      videoRecommendations: attachKompisKnowledgeVideosToAsk({
        scope: input.scope,
        videos: input.knowledgeVideos ?? [],
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
      }),
    };
  }

  if (
    input.scope.workspace === "growth_partner" ||
    input.scope.workspace === "merchant_sales_partner"
  ) {
    const sellerGuidance = buildSellerWorkspaceGuidanceAnswer({
      workspace: input.scope.workspace,
      locale: answerLocale,
      message,
    });
    if (sellerGuidance) {
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(sellerGuidance.answer),
        sources: [
          {
            id: sellerGuidance.sourceId,
            label: sanitizeKompisSourceLabel(
              sellerGuidance.sourceLabel,
              input.t("platform.platformKompis.assistant.sources"),
            ),
            kind: "catalog",
          },
        ],
        actions: resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: sellerGuidance.actionKeys,
        }),
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: sellerGuidance.confidence,
        usedTool: false,
        faqEvidenceCount: 0,
        videoRecommendations: attachKompisKnowledgeVideosToAsk({
          scope: input.scope,
          videos: input.knowledgeVideos ?? [],
          allowedProductRefs: input.allowedProductRefs,
          allowedPanelRefs: input.allowedPanelRefs,
        }),
      };
    }
  }

  if (
    input.scope.workspace === "app" &&
    (isAppDesignPackActivationQuery(message) || conversationIntent.kind === "app_design_pack")
  ) {
    const designPack = buildAppDesignPackActivationAnswer({ t: input.t });
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(designPack.answer),
      sources: [
        {
          id: "app-design-pack-activation",
          label: input.t("platform.platformKompis.assistant.appProductsSourceLabel"),
          kind: "entitlement",
          href: undefined,
        },
      ],
      actions: resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: designPack.actionKeys,
        preferActionKeysOnly: true,
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: designPack.confidence,
      usedTool: false,
      faqEvidenceCount: 0,
      videoRecommendations: attachKompisKnowledgeVideosToAsk({
        scope: input.scope,
        videos: input.knowledgeVideos ?? [],
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
      }),
    };
  }

  // APP seller eligibility — catalog-backed (Agent 1 Product Store), not a canned FAQ.
  if (
    input.scope.workspace === "app" &&
    (isAppSellerEligibilityQuery(message) || conversationIntent.kind === "app_seller")
  ) {
    if (!input.supabase) {
      return {
        ok: false,
        answer: "",
        sources: [],
        actions: [],
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: null,
        usedTool: false,
        errorCode: "search_failed",
      };
    }
    const seller = await buildAppSellerVsSalesPartnerAnswer({
      t: input.t,
      locale: answerLocale,
      supabase: input.supabase,
    });
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(seller.answer),
      sources: [
        {
          id: "app-seller-vs-sales-partner",
          label: input.t("platform.platformKompis.assistant.appCommercialSourceLabel"),
          kind: "catalog",
        },
      ],
      actions: resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: seller.actionKeys,
        preferActionKeysOnly: true,
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: seller.confidence,
      usedTool: true,
      faqEvidenceCount: 0,
      productCards: seller.productCards,
      videoRecommendations: attachKompisKnowledgeVideosToAsk({
        scope: input.scope,
        videos: input.knowledgeVideos ?? [],
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
      }),
    };
  }

  // APP module/product order discovery — same Product Store catalog as /app/explore.
  if (
    input.scope.workspace === "app" &&
    (isAppCommercialDiscoveryQuery(message) || conversationIntent.kind === "app_commercial")
  ) {
    if (!input.supabase) {
      return {
        ok: false,
        answer: "",
        sources: [],
        actions: [],
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: null,
        usedTool: false,
        errorCode: "search_failed",
      };
    }
    const discovery = await buildAppCommercialDiscoveryAnswer({
      t: input.t,
      locale: answerLocale,
      supabase: input.supabase,
    });
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(discovery.answer),
      sources: [
        {
          id: "app-commercial-catalog",
          label: input.t("platform.platformKompis.assistant.appCommercialSourceLabel"),
          kind: "catalog",
        },
      ],
      actions: resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: discovery.actionKeys,
        preferActionKeysOnly: true,
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: discovery.confidence,
      usedTool: true,
      faqEvidenceCount: 0,
      productCards: discovery.productCards,
      videoRecommendations: attachKompisKnowledgeVideosToAsk({
        scope: input.scope,
        videos: input.knowledgeVideos ?? [],
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
      }),
    };
  }

  if (
    input.scope.workspace === "app" &&
    (isAppEntitlementProductsQuery(message) || conversationIntent.kind === "app_products")
  ) {
    if (!input.supabase) {
      return {
        ok: false,
        answer: "",
        sources: [],
        actions: [],
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: null,
        usedTool: false,
        errorCode: "search_failed",
      };
    }
    let entitlement: Awaited<ReturnType<typeof buildAppEntitlementProductsAnswer>>;
    try {
      entitlement = await buildAppEntitlementProductsAnswer({
        supabase: input.supabase,
        t: input.t,
        locale: answerLocale,
      });
    } catch {
      entitlement = { ok: false, errorCode: "entitlement_unavailable" };
    }
    if (entitlement.ok) {
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(entitlement.answer),
        sources: [
          {
            id: "customer-license-center",
            label: input.t("platform.platformKompis.assistant.appProductsSourceLabel"),
            kind: "entitlement",
          },
        ],
        actions: resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: entitlement.actionKeys,
          preferActionKeysOnly: true,
        }),
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: entitlement.confidence,
        usedTool: true,
        faqEvidenceCount: 0,
        productCards: entitlement.productCards,
        videoRecommendations: attachKompisKnowledgeVideosToAsk({
          scope: input.scope,
          videos: input.knowledgeVideos ?? [],
          allowedProductRefs: input.allowedProductRefs,
          allowedPanelRefs: input.allowedPanelRefs,
        }),
      };
    }
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(
        input.t("platform.platformKompis.assistant.appProductsUnavailable"),
      ),
      sources: [],
      actions: resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys: ["subscription"],
        preferActionKeysOnly: true,
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "medium",
      usedTool: false,
      faqEvidenceCount: 0,
    };
  }

  // Vague follow-ups without a resolvable prior topic must not hang on Core search.
  if (
    (input.scope.workspace === "public" ||
      input.scope.workspace === "app" ||
      platformAdminSurface) &&
    isContextualFollowUpQuery(message) &&
    conversationIntent.kind === "none"
  ) {
    return {
      ok: true,
      answer: sanitizeKompisAnswerText(input.t("platform.platformKompis.assistant.unknown")),
      sources: [],
      actions: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "low",
      usedTool: false,
      faqEvidenceCount: 0,
    };
  }

  const customerApp = input.customerAppDict ?? {};
  // Platform/public: empty tenant — never run APP pack fan-out on operator shells.
  // APP / seller: lite tenant (org, license, permissions, discovery, identity, memory)
  // preserves authorized customer knowledge without the full pack/domain load that
  // caused 20–105s hangs. Full loadCompanionTenantContext stays for companion surfaces.
  const customerAskWorkspace =
    input.scope.workspace === "app" ||
    input.scope.workspace === "growth_partner" ||
    input.scope.workspace === "merchant_sales_partner";

  let tenantContext = createEmptyCompanionTenantContext({
    locale: coerceToCustomerActiveLocale(answerLocale),
  });
  if (customerAskWorkspace && input.supabase) {
    try {
      tenantContext = await withAsyncTimeout(
        loadCompanionTenantContextLite(input.supabase, {
          locale: answerLocale,
        }),
        12_000,
        "kompis_tenant_context_lite",
      );
    } catch {
      tenantContext = createEmptyCompanionTenantContext({
        locale: coerceToCustomerActiveLocale(answerLocale),
      });
    }
  }

  const searchOptions: PlatformSearchOptions = {
    t: input.t,
    locale: answerLocale,
    ctx: {
      locale: answerLocale,
      userRole: input.userRole,
    },
    getSearchTermsArray: (key) => getSearchTermsArray(customerApp, key),
    supabase: customerAskWorkspace ? input.supabase : undefined,
    tenantContext,
    companionSurface: false,
  };

  let faqEvidence: FaqEvidenceItem[] = [];
  const shouldLoadFaq =
    workspaceAllowsKecFaqEvidence(input.scope.workspace) &&
    (PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED || input.forceFaqPersistence === true);
  if (shouldLoadFaq) {
    try {
      const loader = input.faqEvidenceLoader ?? loadAuthorizedFaqEvidenceForAsk;
      const faqResult = await loader(input.scope, {
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
        forcePersistenceEnabled: input.forceFaqPersistence === true,
      });
      if (faqResult.ok && !("skipped" in faqResult && faqResult.skipped)) {
        faqEvidence = faqResult.evidence;
      }
    } catch {
      faqEvidence = [];
    }
  }

  try {
    const search = await searchPlatformKnowledge(message, searchOptions);
    const answerBody = search.answer;
    const parts = [
      answerBody.directAnswer,
      answerBody.explanation,
      ...(answerBody.steps ?? []),
    ].filter((part): part is string => Boolean(part && part.trim()));

    const unknown = input.t("platform.platformKompis.assistant.unknown");
    const sourceFallback = input.t("platform.platformKompis.assistant.sources");
    const merged = mergeFaqWithCoreAnswer(faqEvidence, parts, unknown);
    let answer = sanitizeKompisAnswerText(
      platformAdminSurface
        ? adaptPlatformAdminAnswerTerminology(merged, answerLocale)
        : merged,
    );

    // Public/commercial shells must not surface APP tenant templates with {placeholders}
    // or unverified subscription copy as if they were published public facts.
    if (
      (input.scope.workspace === "public" ||
        input.scope.workspace === "growth_partner" ||
        input.scope.workspace === "merchant_sales_partner") &&
      (containsUnresolvedTemplatePlaceholders(answer) ||
        /\bOpen Billing\b|\bOpen Subscription\b|\{planLabel\}|\{planKey\}/i.test(answer))
    ) {
      answer = input.t("platform.platformKompis.assistant.unknown");
    }

    // Platform operators must never receive generic APP-portal guidance.
    if (platformAdminSurface && looksLikeAppPortalGuidance(answer)) {
      const navActions = resolveAskActions({ message, scope: input.scope, t: input.t });
      if (navActions.length > 0) {
        const primary = navActions[0]!;
        answer = sanitizeKompisAnswerText(
          answerLocale === "no"
            ? `Åpne ${primary.label} i Plattformadmin for denne oppgaven.`
            : answerLocale === "sv"
              ? `Öppna ${primary.label} i Plattformsadmin för den här uppgiften.`
              : `Open ${primary.label} in Platform Admin for this task.`,
        );
        return {
          ok: true,
          answer,
          sources: withoutDuplicateSourceHrefs(
            [
              {
                id: primary.href,
                label: primary.label,
                kind: "platform_route",
                href: primary.href,
              },
            ],
            navActions,
          ),
          actions: navActions,
          pageContext: toSafePageContextPayload(pageContext),
          modelRoute,
          confidence: "moderate",
          usedTool: false,
          faqEvidenceCount: faqEvidence.length,
          videoRecommendations: attachKompisKnowledgeVideosToAsk({
            scope: input.scope,
            videos: input.knowledgeVideos ?? [],
            allowedProductRefs: input.allowedProductRefs,
            allowedPanelRefs: input.allowedPanelRefs,
          }),
        };
      }
      answer = input.t("platform.platformKompis.assistant.unknown");
    }

    const faqSources: PlatformKompisAskSource[] = faqEvidence.map((item) => ({
      id: item.id,
      label: sanitizeKompisSourceLabel(item.title, sourceFallback),
      kind: "faq",
      href: "/platform/knowledge",
    }));
    const coreSources: PlatformKompisAskSource[] = (answerBody.sources ?? []).map((source) => {
      const raw = source as { id: string; label: string; kind: string; href?: string };
      return {
        id: raw.id,
        label: sanitizeKompisSourceLabel(raw.label, sourceFallback),
        kind: raw.kind,
        href: safeInternalHref(raw.href) ?? safeInternalHref(raw.id),
      };
    });

    const videoRecommendations = attachKompisKnowledgeVideosToAsk({
      scope: input.scope,
      videos: input.knowledgeVideos ?? [],
      allowedProductRefs: input.allowedProductRefs,
      allowedPanelRefs: input.allowedPanelRefs,
    });

    const actions = resolveAskActions({
      message,
      scope: input.scope,
      t: input.t,
      actionKeys: (answerBody.actions ?? [])
        .map((action) => action.routeKey)
        .filter((key): key is string => Boolean(key)),
    });

    return {
      ok: true,
      answer: answer || unknown,
      sources: [...faqSources, ...coreSources],
      actions,
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: answerBody.confidence ?? (faqEvidence.length > 0 ? "high" : null),
      usedTool: Boolean(answerBody.liveIntegrationToolUsed),
      faqEvidenceCount: faqEvidence.length,
      videoRecommendations,
    };
  } catch {
    if (faqEvidence.length > 0) {
      const sourceFallback = input.t("platform.platformKompis.assistant.sources");
      const faqAnswer = composeFaqMockAnswer(
        faqEvidence,
        input.t("platform.platformKompis.assistant.unknown"),
      );
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(
          platformAdminSurface
            ? adaptPlatformAdminAnswerTerminology(faqAnswer, answerLocale)
            : faqAnswer,
        ),
        sources: faqEvidence.map((item) => ({
          id: item.id,
          label: sanitizeKompisSourceLabel(item.title, sourceFallback),
          kind: "faq",
        })),
        actions: resolveAskActions({ message, scope: input.scope, t: input.t }),
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: "high",
        usedTool: false,
        faqEvidenceCount: faqEvidence.length,
        videoRecommendations: attachKompisKnowledgeVideosToAsk({
          scope: input.scope,
          videos: input.knowledgeVideos ?? [],
          allowedProductRefs: input.allowedProductRefs,
          allowedPanelRefs: input.allowedPanelRefs,
        }),
      };
    }
    return {
      ok: false,
      answer: "",
      sources: [],
      actions: [],
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: null,
      usedTool: false,
      errorCode: "search_failed",
    };
  }
}

function scopeBlocksPrivateMemory(scope: PlatformKompisScope, message: string): boolean {
  if (scope.allowPrivateCustomerMemory) return false;
  return /\b(pame|personal memory|minne om|private conversation|privat samtale)\b/i.test(
    message,
  );
}

function scopeBlocksUnauthorizedAnalysis(
  scope: PlatformKompisScope,
  task: PlatformKompisRouteTask,
): boolean {
  if (task !== "authorized_analysis") return false;
  // Platform aggregates only for platform operators on the platform workspace.
  return !scope.allowCrossTenantAggregates;
}
