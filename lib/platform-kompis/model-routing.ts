/**
 * Platform Kompis model routing — maps task classes to existing approved profiles.
 * Does not switch providers or invent new secrets. Owner YES required for new models.
 *
 * Current runtime (Kompis operator): openai_compatible · gpt-4.1-mini
 * via AIPIFY_KOMPIS_AI_API_KEY / AIPIFY_KOMPIS_AI_BASE_URL.
 */

import {
  getKompisModelProfile,
  resolveKompisHealthProfile,
  resolveKompisPlannerProfile,
  type KompisModelProfile,
} from "@/lib/kompis-operator/model-profiles";
import { selectModelProfile } from "@/lib/intelligence/router";
import type { IntelligenceTask } from "@/lib/intelligence/tasks";

export type PlatformKompisModelTier = "fast" | "balanced" | "advanced" | "fallback";

export type PlatformKompisModelRoute = {
  tier: PlatformKompisModelTier;
  profileId: string;
  modelAlias: string;
  providerFamily: "openai_compatible" | "aipify_managed";
  costClass: "low" | "standard" | "unknown";
  intelligenceTask?: IntelligenceTask;
  rationale: string;
};

/** Documented OpenAI standard list prices (USD / 1M tokens), verified 2026-12-04. */
export const DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M = {
  currency: "USD",
  unit: "1M_tokens",
  priceVersion: "openai-docs-2026-12-04",
  sourceUrl: "https://developers.openai.com/api/docs/pricing",
  models: {
    "gpt-4.1-mini": { input: 0.4, cachedInput: 0.1, output: 1.6, status: "deprecated_but_active" },
    "gpt-4.1": { input: 2.0, cachedInput: 0.5, output: 8.0, status: "deprecated_but_active" },
    "gpt-4o-mini": { input: 0.15, cachedInput: 0.075, output: 0.6, status: "deprecated_but_active" },
    "gpt-5-mini": { input: 0.25, cachedInput: 0.025, output: 2.0, status: "recommended_candidate" },
    "gpt-5-nano": { input: 0.05, cachedInput: 0.005, output: 0.4, status: "fast_candidate" },
    "gpt-5": { input: 1.25, cachedInput: 0.125, output: 10.0, status: "advanced_candidate" },
  },
} as const;

export type PlatformKompisRouteTask =
  | "faq_lookup"
  | "navigation_help"
  | "guided_assistance"
  | "authorized_analysis"
  | "tool_planning"
  | "summary";

export function resolvePlatformKompisModelRoute(
  task: PlatformKompisRouteTask,
): PlatformKompisModelRoute {
  const planner = resolveKompisPlannerProfile();
  const fallback = resolveKompisHealthProfile();
  const summary = getKompisModelProfile("kompis_result_summary_v1");

  switch (task) {
    case "faq_lookup":
    case "navigation_help":
    case "summary": {
      const profile = summary ?? fallback;
      return {
        tier: "fast",
        profileId: profile.id,
        modelAlias: profile.modelAlias,
        providerFamily: "openai_compatible",
        costClass: profile.costClass,
        intelligenceTask: "knowledge_retrieval",
        rationale:
          "Deterministic FAQ/navigation and short summaries should use the low-cost summary/fallback profile; prefer Core lookup over model when possible.",
      };
    }
    case "guided_assistance":
    case "tool_planning": {
      return {
        tier: "balanced",
        profileId: planner.id,
        modelAlias: planner.modelAlias,
        providerFamily: "openai_compatible",
        costClass: planner.costClass,
        intelligenceTask: "installation_guidance",
        rationale:
          "Normal guidance and allowlisted tools use the existing planner balanced profile.",
      };
    }
    case "authorized_analysis": {
      const intelligence = selectModelProfile({ task: "executive_summary" });
      return {
        tier: "advanced",
        profileId: intelligence?.profile_id ?? planner.id,
        modelAlias: planner.modelAlias,
        providerFamily: intelligence ? "aipify_managed" : "openai_compatible",
        costClass: "standard",
        intelligenceTask: "executive_summary",
        rationale:
          "Demanding authorized analysis maps to Aipify Reasoning / balanced planner until an owner-approved advanced model ID is configured.",
      };
    }
    default: {
      return {
        tier: "fallback",
        profileId: fallback.id,
        modelAlias: fallback.modelAlias,
        providerFamily: "openai_compatible",
        costClass: fallback.costClass,
        rationale: "Unknown task fails closed to the approved fallback profile.",
      };
    }
  }
}

export function resolveApprovedFallbackProfile(): KompisModelProfile {
  return resolveKompisHealthProfile();
}

/**
 * Owner recommendation — config only until YES for model/provider change.
 * Keep current gpt-4.1-mini LIVE; propose gpt-5-mini as Balanced candidate.
 */
export function buildModelChangeRecommendation() {
  const current = resolveKompisPlannerProfile();
  return {
    currentRuntime: {
      providerFamily: current.providerFamily,
      modelAlias: current.modelAlias,
      profileId: current.id,
      env: "AIPIFY_KOMPIS_AI_API_KEY",
      baseUrlEnv: "AIPIFY_KOMPIS_AI_BASE_URL",
      listPrice: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-4.1-mini"],
      note: "gpt-4.1-mini is marked deprecated on OpenAI docs; still the active runtime alias.",
    },
    recommendedTiers: {
      fast: {
        candidateAlias: "gpt-5-nano",
        listPrice: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-5-nano"],
        why: "Cheapest approved-family option for FAQ/navigation when Core lookup is insufficient.",
      },
      balanced: {
        candidateAlias: "gpt-5-mini",
        listPrice: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-5-mini"],
        why: "Lower input cost than gpt-4.1-mini with stronger tool/instruction following for normal guidance.",
      },
      advanced: {
        candidateAlias: "gpt-5",
        listPrice: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-5"],
        why: "Reserve for authorized Platform analysis only; not default.",
      },
      fallback: {
        candidateAlias: "gpt-4.1-mini",
        listPrice: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-4.1-mini"],
        why: "Keep current alias as fail-closed reserve until gpt-5-mini is approved and verified.",
      },
    },
    ownerApprovalRequired: true,
    noAutomaticProviderSwitch: true,
    priceCurrency: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.currency,
    priceVersion: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.priceVersion,
    sourceUrl: DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.sourceUrl,
  };
}
