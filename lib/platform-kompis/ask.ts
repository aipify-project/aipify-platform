import { searchPlatformKnowledge } from "@/lib/companion-platform-knowledge/search";
import type { PlatformSearchOptions } from "@/lib/companion-platform-knowledge/types";
import { createEmptyCompanionTenantContext } from "@/lib/companion-runtime/companion-tenant-context";
import { loadCompanionTenantContextLite } from "@/lib/companion-runtime/tenant-context";
import { withAsyncTimeout } from "@/lib/core/async-with-timeout";
import { coerceToCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import type { KompisCatalogProductCard } from "./load-app-catalog-for-ask";
import { attachInteractiveKompisAsk } from "./interactive-ask-attachment";
import type { KompisStructuredComponent } from "./structured-components";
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
  looksLikePlatformAdminGuidance,
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";
import {
  buildPageCapabilityGuidance,
  detectPageCapabilityIntent,
} from "./page-capability-guidance";
import {
  resolveKompisNavigationActions,
  workspaceToNavigationSurface,
  type KompisResolvedNavigationAction,
} from "@/lib/kompis-navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { containsUnresolvedTemplatePlaceholders } from "./answer-sanitize";
import {
  buildPublicCommercialProductAnswer,
  buildPublicKompisWebPricingAnswer,
  buildPublicSellerProgramAnswer,
  isPublicCommercialProductQuery,
  isPublicKompisWebPricingQuery,
  isPublicSellerProgramQuery,
} from "./public-catalog-answers";
import {
  buildSellerAddressGuidanceAnswer,
  buildSellerWorkspaceGuidanceAnswer,
  isSellerAddressChangeQuery,
  isSellerOperationsQuery,
} from "./seller-workspace-guidance";
import {
  buildSalesGuideKompisAnswer,
  isSalesGuideQuery,
} from "@/lib/sales-guide/kompis-grounding";
import {
  buildPublicSellerFollowUpAnswer,
  parseBoundedConversationHistory,
  resolveConversationIntent,
  type KompisConversationTurn,
} from "./conversation-context";
import {
  authorizedCatalogToLivePack,
  loadAuthorizedCatalogEvidence,
  shouldRetrieveCatalogEvidence,
  type AuthorizedCatalogEvidence,
} from "./authorized-catalog-evidence";
import { isAppEntitlementProductsQuery } from "./app-entitlement-products";
import type { PlatformAuthorizedEvidence } from "@/lib/companion-platform-knowledge/types";
import { reasonAuthenticatedKompisAsk } from "./grounded-ask-reasoner";
import { resolvePlatformKompisPageTitle } from "./labels";
import { formatKompisTrustedLocalClock } from "./trusted-local-clock";
import {
  buildAcademyStartEvidence,
  buildAipifyOverviewEvidence,
  buildAppDeniedLifetimeLicenseCustomersEvidence,
  buildAppDeniedPlatformSellerCountsEvidence,
  buildEcommerceHelpEvidence,
  buildExtraDomainPricingEvidence,
  buildKompisWebPlanDiffEvidence,
  buildLifetimeLicenseCustomersEvidence,
  buildWebVsBedriftEvidence,
  isAcademyStartQuery,
  isAipifyOverviewQuery,
  isEcommerceHelpQuery,
  isExtraDomainPricingQuery,
  isKompisWebPlanDiffQuery,
  isLifetimeLicenseCustomersQuery,
  isPlatformCommercialCatalogQuery,
  isPlatformSellerCountsQuery,
  isCompanySellerCommissionTermsDraftQuery,
  isSellerCommissionCalcQuery,
  isSellerEligibleProductsQuery,
  isSellerPayoutTimingQuery,
  isWebVsBedriftQuery,
  loadPlatformCommercialCatalogEvidence,
  loadPlatformSellerCountsEvidence,
  loadSellerPartnerEvidence,
  preferAuthorizedLiveDraft,
  preferSellerAuthorizedDraft,
  type LiveEvidencePack,
} from "./authorized-live-evidence";
import { loadSellerCampaignEvidence } from "./seller-campaign-evidence-load";
import { isSellerCampaignQuery } from "./seller-campaign-evidence";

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
  /** Typed interactive components — text remains the fallback. */
  components?: KompisStructuredComponent[];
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

function uniqueSourcesById(sources: PlatformKompisAskSource[]): PlatformKompisAskSource[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    if (seen.has(source.id)) return false;
    seen.add(source.id);
    return true;
  });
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
  if (href.includes("://") || href.includes("\\") || href.startsWith("//")) return undefined;
  const allowed =
    href === "/platform" ||
    href.startsWith("/platform/") ||
    href === "/app" ||
    href.startsWith("/app/") ||
    href.startsWith("/partners/") ||
    href === "/" ||
    href.startsWith("/growth-partners") ||
    href === "/sales-partner" ||
    href.startsWith("/sales-partner/") ||
    href === "/contact/support" ||
    href.startsWith("/contact/support") ||
    href === "/start" ||
    href.startsWith("/start/") ||
    href === "/kompis-web" ||
    href.startsWith("/kompis-web/") ||
    href === "/kompis-bedrift" ||
    href.startsWith("/kompis-bedrift/");
  if (!allowed) return undefined;
  return href;
}

function dedupeActionsByHref(
  actions: KompisResolvedNavigationAction[],
): KompisResolvedNavigationAction[] {
  const seen = new Set<string>();
  const out: KompisResolvedNavigationAction[] = [];
  for (const action of actions) {
    const key = `${action.href}::${action.actionKey}`;
    if (seen.has(key) || seen.has(action.href)) continue;
    seen.add(key);
    seen.add(action.href);
    out.push(action);
  }
  return out;
}

function meaningfulSources(
  sources: PlatformKompisAskSource[],
  sourcesLabel: string,
): PlatformKompisAskSource[] {
  return sources.filter((source) => {
    const label = (source.label ?? "").trim();
    if (!label) return false;
    if (label === sourcesLabel) return false;
    if (/^(sources?|kilder?)$/i.test(label)) return false;
    return true;
  });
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

  // Preferred navigation actions collected from detectors — never final answers.
  let preferredActionKeys: string[] | undefined;

  // Platform Admin: detect navigation intents as retrieval hints only — never return canned copy.
  let platformGuidanceEvidence: PlatformAuthorizedEvidence | null = null;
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
      preferredActionKeys = guidance.actionKeys;
      platformGuidanceEvidence = {
        sourceId: "platform-admin-authorized-routes",
        sourceLabel: input.t("platform.platformKompis.assistant.sources"),
        facts: guidance.sources.map((source) => {
          const href = typeof source.href === "string" ? source.href : source.id;
          return `authorized_platform_route: ${source.label}; href=${href}`;
        }),
      };
    }
  }

  // Public aipify.ai marketing shell — catalog contracts become retrieval evidence +
  // natural retrievalAnswer for the grounded model. Frozen Website Kompis visitor
  // chain (/api/marketing/companion/ask) is a separate path and is not modified here.
  let publicCatalogEvidence: PlatformAuthorizedEvidence | null = null;
  let publicCatalogNaturalAnswer: string | null = null;
  if (input.scope.workspace === "public") {
    const wantPricing =
      isPublicKompisWebPricingQuery(message) || conversationIntent.kind === "public_pricing";
    const wantSeller =
      isPublicSellerProgramQuery(message) || conversationIntent.kind === "public_seller";
    if (wantPricing) {
      const pricing = buildPublicKompisWebPricingAnswer(answerLocale);
      if (pricing) {
        publicCatalogNaturalAnswer = pricing.answer;
        publicCatalogEvidence = {
          sourceId: pricing.sourceId,
          sourceLabel: pricing.sourceLabel,
          facts: pricing.answer
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 20)
            .map((line) => `public_catalog: ${line}`),
        };
        preferredActionKeys = pricing.actionKeys;
      }
    } else if (isPublicCommercialProductQuery(message)) {
      const commercial = buildPublicCommercialProductAnswer(message, answerLocale);
      if (commercial) {
        publicCatalogNaturalAnswer = commercial.answer;
        publicCatalogEvidence = {
          sourceId: commercial.sourceId,
          sourceLabel: commercial.sourceLabel,
          facts: commercial.answer
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 20)
            .map((line) => `public_catalog: ${line}`),
        };
        preferredActionKeys = commercial.actionKeys;
      }
    } else if (wantSeller) {
      const sellerDirect = isPublicSellerProgramQuery(message);
      const followUp = buildPublicSellerFollowUpAnswer(answerLocale);
      const seller = sellerDirect
        ? buildPublicSellerProgramAnswer(answerLocale)
        : {
            ok: true as const,
            answer: followUp.answer,
            confidence: "moderate" as const,
            sourceId: "aipify-seller-public",
            sourceLabel: "Aipify Seller",
            actionKeys: followUp.actionKeys,
          };
      publicCatalogNaturalAnswer = seller.answer;
      publicCatalogEvidence = {
        sourceId: seller.sourceId,
        sourceLabel: seller.sourceLabel,
        facts: seller.answer
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 20)
          .map((line) => `public_seller: ${line}`),
      };
      preferredActionKeys = seller.actionKeys;
    }
  }

  // Live Core / sealed-catalog evidence packs (retrieval for model — not hardcoded Q&A).
  let liveEvidencePack: LiveEvidencePack | null = null;
  let liveNaturalAnswer: string | null = null;
  let liveProductCards: KompisCatalogProductCard[] = [];
  let pageCapabilityActive = false;

  // Current-page capabilities (e.g. Knowledge Center) — language of the question.
  const pageCapabilityIntent = detectPageCapabilityIntent(message, input.pathname);
  if (pageCapabilityIntent) {
    const capability = buildPageCapabilityGuidance({
      intent: pageCapabilityIntent,
      message,
      uiLocale: answerLocale,
    });
    liveNaturalAnswer = capability.naturalDraft;
    preferredActionKeys = capability.actionKeys;
    pageCapabilityActive = true;
    platformGuidanceEvidence = {
      sourceId: "page-capability-knowledge-center",
      sourceLabel: capability.sources[0]?.label ?? "Knowledge Center",
      facts: [
        `page_path: ${input.pathname}`,
        `capability: ${pageCapabilityIntent}`,
        ...capability.naturalDraft
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 12)
          .map((line) => `page_capability: ${line}`),
      ],
    };
  }

  if (platformAdminSurface && input.supabase && isPlatformSellerCountsQuery(message)) {
    liveEvidencePack = await loadPlatformSellerCountsEvidence(input.supabase, answerLocale);
  } else if (!platformAdminSurface && isPlatformSellerCountsQuery(message)) {
    liveEvidencePack = buildAppDeniedPlatformSellerCountsEvidence(
      answerLocale,
      input.scope.workspace,
    );
  } else if (
    platformAdminSurface &&
    input.supabase &&
    (isPlatformCommercialCatalogQuery(message) ||
      detectPlatformAdminGuidanceIntent(message) === "seller_commission_rates")
  ) {
    liveEvidencePack = await loadPlatformCommercialCatalogEvidence(
      input.supabase,
      answerLocale,
    );
  } else if (
    (platformAdminSurface ||
      input.scope.workspace === "public" ||
      input.scope.workspace === "app" ||
      input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner") &&
    isKompisWebPlanDiffQuery(message)
  ) {
    liveEvidencePack = buildKompisWebPlanDiffEvidence(answerLocale);
  } else if (isLifetimeLicenseCustomersQuery(message)) {
    liveEvidencePack = platformAdminSurface
      ? buildLifetimeLicenseCustomersEvidence(answerLocale)
      : buildAppDeniedLifetimeLicenseCustomersEvidence(answerLocale, input.scope.workspace);
  } else if (
    (input.scope.workspace === "app" || input.scope.workspace === "public") &&
    isExtraDomainPricingQuery(message)
  ) {
    liveEvidencePack = buildExtraDomainPricingEvidence(answerLocale);
  } else if (
    (input.scope.workspace === "public" ||
      input.scope.workspace === "app" ||
      input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner" ||
      platformAdminSurface) &&
    isWebVsBedriftQuery(message)
  ) {
    liveEvidencePack = buildWebVsBedriftEvidence(answerLocale);
  } else if (
    (input.scope.workspace === "public" ||
      input.scope.workspace === "app" ||
      input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner") &&
    isEcommerceHelpQuery(message)
  ) {
    liveEvidencePack = buildEcommerceHelpEvidence(answerLocale);
  }

  if (liveEvidencePack) {
    // Page-capability draft wins over commercial catalog packs on the same turn
    // when the operator is clearly asking about the current KC page functions.
    if (!pageCapabilityActive) {
      liveNaturalAnswer = liveEvidencePack.naturalDraft;
      liveProductCards = liveEvidencePack.productCards;
      if (liveEvidencePack.actionKeys.length > 0) {
        preferredActionKeys = liveEvidencePack.actionKeys;
      }
    }
  }

  // Seller / APP commercial detectors may optimize catalog retrieval — never return canned answers.
  let catalogEvidence: AuthorizedCatalogEvidence | null = null;
  let sellerRouteEvidence: PlatformAuthorizedEvidence | null = null;
  let sellerNaturalAnswer: string | null = null;

  const sellerShell =
    input.scope.workspace === "app" ||
    input.scope.workspace === "growth_partner" ||
    input.scope.workspace === "merchant_sales_partner";

  if (sellerShell && isSellerAddressChangeQuery(message)) {
    const addressGuidance = buildSellerAddressGuidanceAnswer(answerLocale);
    sellerNaturalAnswer = addressGuidance.answer;
    sellerRouteEvidence = {
      sourceId: "seller-profile-address",
      sourceLabel: "Profile",
      facts: [
        "authorized_route: My profile / personal address",
        "href=/app/profile",
        "note=address may lock after complete save; request correction to unlock",
        "note=payout details are under the Payout tab on the same profile page",
        ...addressGuidance.answer
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 8)
          .map((line) => `seller_guidance: ${line}`),
      ],
    };
    preferredActionKeys = ["sellerProfile"];
  } else if (
    input.scope.workspace === "merchant_sales_partner" &&
    isCompanySellerCommissionTermsDraftQuery(message)
  ) {
    const termsHref = "/app/sales-partner/settings?tab=commission";
    const isNoFamily =
      answerLocale === "no" ||
      String(answerLocale).startsWith("nb") ||
      String(answerLocale).startsWith("nn");
    sellerNaturalAnswer = isNoFamily
      ? `Jeg kan hjelpe deg med struktur for Provisjonsvilkår (selgerforhold, provisjon/kvalifisering, oppgjør, refusjoner, markedsføring, oppsigelse). Jeg finner ikke opp bedriftsspesifikke vilkår eller satser — satser settes per produkt/variant. Åpne ${termsHref}, lagre utkast, og publiser før rekruttering. Publiserte vilkår er påkrevd før nye søknader.`
      : `I can help structure Commission Terms (seller relationship, commission/qualification, settlement, refunds, marketing, termination). I will not invent company-specific conditions or rates — rates stay per product/variant. Open ${termsHref}, save a draft, and publish before recruitment. Published terms are required before new applications.`;
    sellerRouteEvidence = {
      sourceId: "company-seller-commission-terms",
      sourceLabel: isNoFamily ? "Provisjonsvilkår" : "Commission Terms",
      facts: [
        "rule=terms_document_is_not_commission_calculation_engine",
        "rule=published_terms_required_before_recruitment_applications",
        `authorized_route: Commission Terms; href=${termsHref}`,
        "note=no_invented_company_conditions_or_rates",
      ],
    };
    preferredActionKeys = ["salesPartnerSettings"];
  } else if (
    (input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner" ||
      input.scope.workspace === "app") &&
    isSellerCampaignQuery(message)
  ) {
    const campaignLive = await loadSellerCampaignEvidence(answerLocale, message);
    if (campaignLive) {
      liveEvidencePack = campaignLive;
      liveNaturalAnswer = campaignLive.naturalDraft;
      sellerRouteEvidence = campaignLive.toAuthorizedEvidence();
      sellerNaturalAnswer = campaignLive.naturalDraft;
    }
  } else if (
    (input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner" ||
      input.scope.workspace === "app") &&
    input.supabase &&
    (isSellerOperationsQuery(message) ||
      isSellerEligibleProductsQuery(message) ||
      isSellerCommissionCalcQuery(message) ||
      isSellerPayoutTimingQuery(message))
  ) {
    const partnerLive = await loadSellerPartnerEvidence(input.supabase, answerLocale, message);
    if (partnerLive) {
      liveEvidencePack = partnerLive;
      liveNaturalAnswer = partnerLive.naturalDraft;
      liveProductCards = partnerLive.productCards;
      sellerRouteEvidence = partnerLive.toAuthorizedEvidence();
      sellerNaturalAnswer = partnerLive.naturalDraft;
      if (partnerLive.actionKeys.length > 0) {
        preferredActionKeys = partnerLive.actionKeys;
      }
    }
  } else if (!liveEvidencePack && isAcademyStartQuery(message)) {
    liveEvidencePack = buildAcademyStartEvidence(answerLocale, input.scope.workspace);
    liveNaturalAnswer = liveEvidencePack.naturalDraft;
    if (liveEvidencePack.actionKeys.length > 0) {
      preferredActionKeys = liveEvidencePack.actionKeys;
    }
  } else if (
    !liveEvidencePack &&
    input.scope.workspace === "app" &&
    isAipifyOverviewQuery(message)
  ) {
    liveEvidencePack = buildAipifyOverviewEvidence(answerLocale, input.scope.workspace);
    liveNaturalAnswer = liveEvidencePack.naturalDraft;
    if (liveEvidencePack.actionKeys.length > 0) {
      preferredActionKeys = liveEvidencePack.actionKeys;
    }
  } else if (
    (input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner") &&
    isSalesGuideQuery(message)
  ) {
    const guide = buildSalesGuideKompisAnswer({
      locale: answerLocale,
      message,
      workspace: input.scope.workspace,
    });
    if (guide) {
      sellerNaturalAnswer = guide.answer;
      sellerRouteEvidence = {
        sourceId: guide.sourceId,
        sourceLabel: guide.sourceLabel,
        facts: [
          input.scope.workspace === "growth_partner"
            ? "scope=aipify_own_seller_portal"
            : "scope=tenant_merchant_sales_partner_portal",
          "rule=sales guide is learning and does not grant sales rights",
          "rule=do not invent prices, commission, eligibility, or campaign figures",
          `authorized_route: Sales Guide; href=${guide.href}`,
        ],
      };
    }
  } else if (
    (input.scope.workspace === "growth_partner" ||
      input.scope.workspace === "merchant_sales_partner") &&
    isSellerOperationsQuery(message)
  ) {
    const sellerGuidance = buildSellerWorkspaceGuidanceAnswer({
      workspace: input.scope.workspace,
      locale: answerLocale,
      message,
    });
    if (sellerGuidance) {
      sellerNaturalAnswer = sellerGuidance.answer;
      sellerRouteEvidence = {
        sourceId: sellerGuidance.sourceId,
        sourceLabel: sellerGuidance.sourceLabel,
        facts: [
          input.scope.workspace === "growth_partner"
            ? "scope=aipify_own_seller_portal"
            : "scope=tenant_merchant_sales_partner_portal",
          "rule=commission amounts and rates require Core ledger / product evidence — never invent balances",
          "rule=seller may see only their own authorized commission rates and status",
          "rule=exam answer keys are never shared",
          "authorized_surfaces=products,sales_links,commission,settlement",
          ...sellerGuidance.answer
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 12)
            .map((line) => `seller_guidance: ${line}`),
        ],
      };
      if (sellerGuidance.actionKeys.length > 0) {
        preferredActionKeys = sellerGuidance.actionKeys;
      }
    }
  }

  if (
    input.scope.workspace === "app" &&
    input.supabase &&
    (shouldRetrieveCatalogEvidence(message) ||
      isExtraDomainPricingQuery(message) ||
      conversationIntent.kind === "app_commercial" ||
      conversationIntent.kind === "app_products" ||
      conversationIntent.kind === "app_seller" ||
      conversationIntent.kind === "app_design_pack")
  ) {
    try {
      catalogEvidence = await loadAuthorizedCatalogEvidence({
        supabase: input.supabase,
        t: input.t,
        locale: answerLocale,
      });
      if (
        liveEvidencePack?.sourceId !== "seller-partner-overview" &&
        liveEvidencePack?.sourceId !== "denied-platform-seller-counts" &&
        liveEvidencePack?.sourceId !== "denied-lifetime-licenses" &&
        liveEvidencePack?.sourceId !== "academy-start" &&
        liveEvidencePack?.sourceId !== "aipify-overview"
      ) {
        preferredActionKeys = catalogEvidence.actionKeys;
      }
      if (
        !liveEvidencePack &&
        (isAppEntitlementProductsQuery(message) ||
          conversationIntent.kind === "app_products")
      ) {
        liveEvidencePack = authorizedCatalogToLivePack(catalogEvidence, input.t);
        liveNaturalAnswer = liveEvidencePack.naturalDraft;
        liveProductCards = liveEvidencePack.productCards;
        if (liveEvidencePack.actionKeys.length > 0) {
          preferredActionKeys = liveEvidencePack.actionKeys;
        }
      }
    } catch {
      catalogEvidence = null;
    }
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

  const trustedClock = formatKompisTrustedLocalClock(answerLocale);
  const mergedEvidenceFacts: string[] = [
    ...(platformGuidanceEvidence?.facts ?? []),
    ...(liveEvidencePack?.facts ?? []),
    ...(sellerRouteEvidence?.facts ?? []),
    ...(catalogEvidence?.facts ?? []),
    ...(publicCatalogEvidence?.facts ?? []),
    `page_path: ${input.pathname}`,
    `trusted_local_clock: ${trustedClock.localDisplay}`,
    `trusted_timezone: ${trustedClock.timeZone}`,
    `trusted_server_instant_utc_reference_only: ${trustedClock.isoUtc}`,
  ];
  const authorizedEvidence: PlatformAuthorizedEvidence | null =
    mergedEvidenceFacts.length > 0
      ? {
          sourceId:
            liveEvidencePack?.sourceId ??
            catalogEvidence?.sourceId ??
            sellerRouteEvidence?.sourceId ??
            platformGuidanceEvidence?.sourceId ??
            publicCatalogEvidence?.sourceId ??
            "kompis-runtime-context",
          sourceLabel:
            liveEvidencePack?.sourceLabel ??
            catalogEvidence?.sourceLabel ??
            sellerRouteEvidence?.sourceLabel ??
            platformGuidanceEvidence?.sourceLabel ??
            publicCatalogEvidence?.sourceLabel ??
            input.t("platform.platformKompis.assistant.sources"),
          facts: mergedEvidenceFacts,
        }
      : null;

  const searchOptions: PlatformSearchOptions = {
    t: input.t,
    locale: answerLocale,
    ctx: {
      locale: answerLocale,
      userRole: input.userRole,
    },
    getSearchTermsArray: (key) => getSearchTermsArray(customerApp, key),
    // Platform Admin / Support also need Core supabase for KC and foundation retrieval.
    supabase: input.supabase,
    tenantContext,
    companionSurface: false,
    authorizedEvidence,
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
    const coreSources: PlatformKompisAskSource[] = (answerBody.sources ?? [])
      .map((source) => {
        const raw = source as { id: string; label: string; kind: string; href?: string };
        return {
          id: raw.id,
          label: sanitizeKompisSourceLabel(raw.label, sourceFallback),
          kind: raw.kind,
          href: safeInternalHref(raw.href) ?? safeInternalHref(raw.id),
        };
      })
      .filter((source) => {
        if (!liveEvidencePack && !catalogEvidence) return true;
        const id = source.id.toLowerCase();
        const label = (source.label ?? "").toLowerCase();
        if (id === "knowledge-gap" || id === "grounded-live-gap") return false;
        if (id.includes("api-key") || label.includes("api key") || label.includes("api-nøkkel")) {
          return false;
        }
        if (id === "add-team-members" || /team.?member|legg til ansatte|add team/i.test(label)) {
          return false;
        }
        if (liveEvidencePack) {
          return id === liveEvidencePack.sourceId.toLowerCase();
        }
        return true;
      });

    const videoRecommendations = attachKompisKnowledgeVideosToAsk({
      scope: input.scope,
      videos: input.knowledgeVideos ?? [],
      allowedProductRefs: input.allowedProductRefs,
      allowedPanelRefs: input.allowedPanelRefs,
    });

    const retrievalActionKeys = (answerBody.actions ?? [])
      .map((action) => action.routeKey)
      .filter((key): key is string => Boolean(key));
    let actions = dedupeActionsByHref(
      resolveAskActions({
        message,
        scope: input.scope,
        t: input.t,
        actionKeys:
          preferredActionKeys && preferredActionKeys.length > 0
            ? preferredActionKeys
            : retrievalActionKeys,
        preferActionKeysOnly: Boolean(preferredActionKeys?.length),
      }),
    );

    // Invoke Core grounded model after retrieval for all Platform Kompis shells,
    // including public aipify.ai Buddy. Frozen Website Kompis visitor chain
    // (/api/marketing/companion/ask) stays untouched and is not this path.
    {
      const pageLabel = resolvePlatformKompisPageTitle(
        pageContext.pageId,
        {
          pageTitleKnowledgeCenter: input.t("platform.nav.knowledgeCenter"),
          pageTitlePublic: input.t("platform.platformKompis.assistant.pageTitlePublic"),
        },
        pageContext.titleKey,
      );
      const authorizedNatural =
        liveNaturalAnswer || publicCatalogNaturalAnswer || sellerNaturalAnswer || null;
      const retrievalForModel =
        liveEvidencePack?.naturalDraft
          ? liveEvidencePack.naturalDraft
          : authorizedNatural &&
              (answer === unknown ||
                !answer.trim() ||
                containsUnresolvedTemplatePlaceholders(answer))
            ? authorizedNatural
            : answer || authorizedNatural || unknown;
      const reasoned = await reasonAuthenticatedKompisAsk({
        message,
        answerLocale,
        workspace: input.scope.workspace,
        pathname: input.pathname,
        pageLabel,
        retrievalAnswer: retrievalForModel,
        evidenceFacts: mergedEvidenceFacts,
        conversationHistory,
        supabase: input.supabase,
        organizationId: input.scope.organizationId,
      });
      if (reasoned.ok) {
        answer = sanitizeKompisAnswerText(
          platformAdminSurface
            ? adaptPlatformAdminAnswerTerminology(reasoned.text, answerLocale)
            : reasoned.text,
        );
      } else if (
        authorizedNatural &&
        (answer === unknown || !answer.trim())
      ) {
        // Model unavailable: still return natural authorized prose — never raw evidence keys.
        answer = sanitizeKompisAnswerText(authorizedNatural);
      }
      if (
        liveEvidencePack?.naturalDraft &&
        (/ikke tilgang|dessverre ikke|could not find|ingen god nok|do not have access|don't have access/i.test(
          answer,
        ) ||
          preferAuthorizedLiveDraft(answer, liveEvidencePack))
      ) {
        answer = sanitizeKompisAnswerText(liveEvidencePack.naturalDraft);
      }
    }

    // After model reasoning: strip APP-portal copy that leaked into Platform Admin.
    if (platformAdminSurface && looksLikeAppPortalGuidance(answer)) {
      actions = dedupeActionsByHref(
        resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: preferredActionKeys,
        }),
      );
      if (actions.length > 0) {
        const primary = actions[0]!;
        answer = sanitizeKompisAnswerText(
          answerLocale === "no"
            ? `Åpne ${primary.label} i Plattformadmin for denne oppgaven.`
            : answerLocale === "sv"
              ? `Öppna ${primary.label} i Plattformsadmin för den här uppgiften.`
              : `Open ${primary.label} in Platform Admin for this task.`,
        );
      } else {
        answer = input.t("platform.platformKompis.assistant.unknown");
      }
    }

    // APP customer shell: strip Platform Admin operator copy that leaked across roles.
    if (input.scope.workspace === "app" && looksLikePlatformAdminGuidance(answer)) {
      if (liveNaturalAnswer) {
        answer = sanitizeKompisAnswerText(liveNaturalAnswer);
      } else {
        actions = dedupeActionsByHref(
          resolveAskActions({
            message,
            scope: input.scope,
            t: input.t,
            actionKeys: preferredActionKeys,
          }),
        );
        if (actions.length > 0) {
          const primary = actions[0]!;
          answer = sanitizeKompisAnswerText(
            answerLocale === "no"
              ? `Åpne ${primary.label} i din Aipify APP for denne oppgaven.`
              : answerLocale === "sv"
                ? `Öppna ${primary.label} i din Aipify APP för den här uppgiften.`
                : `Open ${primary.label} in your Aipify APP for this task.`,
          );
        } else {
          answer = input.t("platform.platformKompis.assistant.unknown");
        }
      }
    }

    // Public marketing: if the model invents APP portal / Business Packs boilerplate
    // while we have authorized catalog natural evidence, prefer that evidence draft.
    if (
      input.scope.workspace === "public" &&
      (liveNaturalAnswer || publicCatalogNaturalAnswer) &&
      looksLikeAppPortalGuidance(answer)
    ) {
      answer = sanitizeKompisAnswerText(
        (liveNaturalAnswer || publicCatalogNaturalAnswer) as string,
      );
    }

    // Current-page capability: prefer authorized page guidance over unknown / Support dead-end.
    if (
      pageCapabilityActive &&
      liveNaturalAnswer &&
      (answer === unknown ||
        !answer.trim() ||
        /open a support request|åpne en supportforespørsel|could not find a reliable answer/i.test(
          answer,
        ))
    ) {
      answer = sanitizeKompisAnswerText(liveNaturalAnswer);
      actions = dedupeActionsByHref(
        resolveAskActions({
          message,
          scope: input.scope,
          t: input.t,
          actionKeys: preferredActionKeys,
        }),
      );
    }

    const liveSource: PlatformKompisAskSource[] = pageCapabilityActive
      ? [
          {
            id: "page-capability-knowledge-center",
            label: "Knowledge Center",
            kind: "platform_route",
            href: safeInternalHref("/platform/knowledge/evolution-center"),
          },
        ]
      : liveEvidencePack
        ? [
            {
              id: liveEvidencePack.sourceId,
              label: liveEvidencePack.sourceLabel,
              kind: "catalog",
              href: safeInternalHref(
                actions.find((a) => a.href)?.href ??
                  liveProductCards.find((c) => c.href)?.href ??
                  undefined,
              ),
            },
          ]
        : [];

    const mergedProductCards = [
      ...liveProductCards,
      ...(catalogEvidence?.productCards ?? []),
    ].filter(
      (card, index, all) => all.findIndex((other) => other.id === card.id) === index,
    );

    const interactive = await attachInteractiveKompisAsk({
      message,
      pathname: input.pathname,
      scope: input.scope,
      supabase: input.supabase,
      t: input.t,
      answer: answer || unknown,
      unknown,
      sources: uniqueSourcesById(
        meaningfulSources(
          withoutDuplicateSourceHrefs([...liveSource, ...faqSources, ...coreSources], actions),
          sourceFallback,
        ),
      ),
      productCards: mergedProductCards,
      videoRecommendations,
    });

    return {
      ok: true,
      answer: interactive.answer,
      sources: interactive.sources,
      actions,
      pageContext: toSafePageContextPayload(pageContext),
      modelRoute,
      confidence: answerBody.confidence ?? (faqEvidence.length > 0 ? "high" : null),
      usedTool:
        Boolean(answerBody.liveIntegrationToolUsed) ||
        Boolean(catalogEvidence) ||
        Boolean(liveEvidencePack) ||
        interactive.usedCompanyKnowledge,
      faqEvidenceCount: faqEvidence.length,
      videoRecommendations,
      productCards: mergedProductCards.length > 0 ? mergedProductCards : undefined,
      components: interactive.components.length > 0 ? interactive.components : undefined,
    };
  } catch {
    if (faqEvidence.length > 0) {
      const sourceFallback = input.t("platform.platformKompis.assistant.sources");
      const faqAnswer = composeFaqMockAnswer(
        faqEvidence,
        input.t("platform.platformKompis.assistant.unknown"),
      );
      const faqVideos = attachKompisKnowledgeVideosToAsk({
        scope: input.scope,
        videos: input.knowledgeVideos ?? [],
        allowedProductRefs: input.allowedProductRefs,
        allowedPanelRefs: input.allowedPanelRefs,
      });
      const interactive = await attachInteractiveKompisAsk({
        message,
        pathname: input.pathname,
        scope: input.scope,
        supabase: input.supabase,
        t: input.t,
        answer: sanitizeKompisAnswerText(
          platformAdminSurface
            ? adaptPlatformAdminAnswerTerminology(faqAnswer, answerLocale)
            : faqAnswer,
        ),
        unknown: input.t("platform.platformKompis.assistant.unknown"),
        sources: faqEvidence.map((item) => ({
          id: item.id,
          label: sanitizeKompisSourceLabel(item.title, sourceFallback),
          kind: "faq",
        })),
        videoRecommendations: faqVideos,
      });
      return {
        ok: true,
        answer: interactive.answer,
        sources: interactive.sources,
        actions: resolveAskActions({ message, scope: input.scope, t: input.t }),
        pageContext: toSafePageContextPayload(pageContext),
        modelRoute,
        confidence: "high",
        usedTool: interactive.usedCompanyKnowledge,
        faqEvidenceCount: faqEvidence.length,
        videoRecommendations: faqVideos,
        components: interactive.components.length > 0 ? interactive.components : undefined,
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
