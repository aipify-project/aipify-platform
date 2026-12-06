import { searchPlatformKnowledge } from "@/lib/companion-platform-knowledge/search";
import type { PlatformSearchOptions } from "@/lib/companion-platform-knowledge/types";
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
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";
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
import { containsUnresolvedTemplatePlaceholders } from "./answer-sanitize";
import {
  buildPublicKompisWebPricingAnswer,
  buildPublicSellerProgramAnswer,
  isPublicKompisWebPricingQuery,
  isPublicSellerProgramQuery,
} from "./public-catalog-answers";
import { buildSellerWorkspaceGuidanceAnswer } from "./seller-workspace-guidance";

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
};

function resolveAskActions(input: {
  message: string;
  scope: PlatformKompisScope;
  t: Translator;
  actionKeys?: readonly string[];
}): KompisResolvedNavigationAction[] {
  const surface = workspaceToNavigationSurface(input.scope.workspace);
  const resolved = resolveKompisNavigationActions({
    query: input.message,
    actionKeys: input.actionKeys,
    surface,
    audiences: input.scope.audiences,
    t: input.t,
    limit: 3,
  });
  return resolved.actions;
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
  const answerLocale = platformAdminSurface
    ? resolvePlatformAdminAnswerLocale({
        message,
        uiLocale: input.scope.locale,
      })
    : input.scope.locale;

  if (platformAdminSurface) {
    const guidanceIntent = detectPlatformAdminGuidanceIntent(message);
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
            : undefined,
      });
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(guidance.answer),
        sources: guidance.sources,
        actions: resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: guidance.actionKeys,
        }),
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
    if (isPublicKompisWebPricingQuery(message)) {
      const pricing = buildPublicKompisWebPricingAnswer(answerLocale);
      if (pricing) {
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
          actions: resolveAskActions({
            message,
            scope: input.scope,
            t: input.t,
            actionKeys: pricing.actionKeys,
          }),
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
    if (isPublicSellerProgramQuery(message)) {
      const seller = buildPublicSellerProgramAnswer(answerLocale);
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
        actions: resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: seller.actionKeys,
        }),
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

  if (input.scope.workspace === "app" && isAppDesignPackActivationQuery(message)) {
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

  if (input.scope.workspace === "app" && isAppEntitlementProductsQuery(message)) {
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
    const entitlement = await buildAppEntitlementProductsAnswer({
      supabase: input.supabase,
      t: input.t,
    });
    if (entitlement.ok) {
      return {
        ok: true,
        answer: sanitizeKompisAnswerText(entitlement.answer),
        sources: [
          {
            id: "customer-license-center",
            label: input.t("platform.platformKompis.assistant.appProductsSourceLabel"),
            kind: "entitlement",
            href: undefined,
          },
        ],
        actions: resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: entitlement.actionKeys,
        }),
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: entitlement.confidence,
        usedTool: true,
        faqEvidenceCount: 0,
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
      }),
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: "medium",
      usedTool: false,
      faqEvidenceCount: 0,
    };
  }

  const customerApp = input.customerAppDict ?? {};
  const searchOptions: PlatformSearchOptions = {
    t: input.t,
    locale: answerLocale,
    ctx: {
      locale: answerLocale,
      userRole: input.userRole,
    },
    getSearchTermsArray: (key) => getSearchTermsArray(customerApp, key),
    supabase: input.supabase,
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
