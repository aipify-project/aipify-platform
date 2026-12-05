/**
 * Email Studio paid Kompis controls — Staging only under exact owner YES.
 * Uses Aipify Intelligence profile selection (email_draft → aipify-balanced).
 * Infrastructure leaf is openai-compatible gpt-4.1-mini under managed-balanced.
 * Never flips Production. Never mutates customer Kompis chat runtime.
 */

import { selectModelProfile } from "@/lib/intelligence/router";
import {
  DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M,
} from "@/lib/platform-kompis/model-routing";
import { resolveKompisPlannerProfile } from "@/lib/kompis-operator/model-profiles";
import { isEmailStudioIntelligenceApiKeyConfigured } from "./intelligence-credentials";

export const EMAIL_STUDIO_KOMPIS_PAID_COMPILE_TIME = false as const;

/** Authorized YES contract for this activation. */
export const EMAIL_STUDIO_KOMPIS_PAID_YES = {
  environment: "staging" as const,
  profileId: "aipify-balanced",
  providerKey: "managed-balanced",
  dailyLimit: 50,
  orgScope: "tenant" as const,
  maxInputTokens: 4000,
  maxOutputTokens: 4000,
  infrastructureModelAlias: "gpt-4.1-mini",
} as const;

const EXPECTED_LIST_PRICE =
  DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-4.1-mini"];

type DayBucket = {
  count: number;
  inputTokens: number;
  outputTokens: number;
  estimatedUsd: number;
  inFlight: number;
};

const usageByTenantDay = new Map<string, DayBucket>();

function dayKey(organizationId: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `${organizationId}:${day}`;
}

function bucketFor(organizationId: string): DayBucket {
  const key = dayKey(organizationId);
  let bucket = usageByTenantDay.get(key);
  if (!bucket) {
    bucket = { count: 0, inputTokens: 0, outputTokens: 0, estimatedUsd: 0, inFlight: 0 };
    usageByTenantDay.set(key, bucket);
  }
  return bucket;
}

/**
 * Staging-only runtime arm. Compile-time remains false.
 * Requires AIPIFY_CORE_ENV=staging + staging merchant gates + named flag.
 */
export function isEmailStudioKompisPaidRuntimeActivated(): boolean {
  if (EMAIL_STUDIO_KOMPIS_PAID_COMPILE_TIME) return true;
  if (process.env.EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED !== "true") return false;
  const core = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (core !== "staging") return false;
  if (process.env.AIPIFY_STAGING_MERCHANT_GATES !== "1") return false;
  return true;
}

export type EmailStudioKompisRoutingPreflight =
  | {
      ok: true;
      profileId: string;
      providerKey: string;
      infrastructureModelAlias: string;
      providerFamily: "openai_compatible";
      listPriceUsdPer1M: { input: number; output: number };
      estimatedUsdPerRequest: number;
      estimatedUsdPer1000: number;
      dailyLimit: number;
      maxInputTokens: number;
      maxOutputTokens: number;
      apiKeyConfigured: boolean;
    }
  | {
      ok: false;
      reason:
        | "paid_not_activated"
        | "profile_mismatch"
        | "provider_key_mismatch"
        | "model_alias_mismatch"
        | "price_mismatch"
        | "api_key_missing";
      detail: string;
      observed?: Record<string, string | number | boolean | null>;
    };

export function estimateEmailStudioKompisRequestUsd(inputTokens: number, outputTokens: number): number {
  const inCost = (inputTokens / 1_000_000) * EXPECTED_LIST_PRICE.input;
  const outCost = (outputTokens / 1_000_000) * EXPECTED_LIST_PRICE.output;
  return Math.round((inCost + outCost) * 1_000_000) / 1_000_000;
}

/**
 * Must run before the first paid call. Stops when routing/price differs from the sealed pack.
 */
export function preflightEmailStudioKompisPaidRouting(): EmailStudioKompisRoutingPreflight {
  if (!isEmailStudioKompisPaidRuntimeActivated()) {
    return {
      ok: false,
      reason: "paid_not_activated",
      detail: "EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED requires Staging env arm under exact YES.",
    };
  }

  const selection = selectModelProfile({ task: "email_draft" });
  if (!selection || selection.profile_id !== EMAIL_STUDIO_KOMPIS_PAID_YES.profileId) {
    return {
      ok: false,
      reason: "profile_mismatch",
      detail: "Intelligence email_draft must resolve aipify-balanced.",
      observed: { profileId: selection?.profile_id ?? null },
    };
  }
  if (selection.provider_key !== EMAIL_STUDIO_KOMPIS_PAID_YES.providerKey) {
    return {
      ok: false,
      reason: "provider_key_mismatch",
      detail: "Intelligence provider_key must be managed-balanced.",
      observed: { providerKey: selection.provider_key },
    };
  }

  const planner = resolveKompisPlannerProfile();
  const modelAlias =
    process.env.AIPIFY_EMAIL_STUDIO_KOMPIS_MODEL_ALIAS?.trim() || planner.modelAlias;
  if (modelAlias !== EMAIL_STUDIO_KOMPIS_PAID_YES.infrastructureModelAlias) {
    return {
      ok: false,
      reason: "model_alias_mismatch",
      detail: "Infrastructure model alias differs materially from sealed pack (gpt-4.1-mini).",
      observed: { modelAlias },
    };
  }

  const list = DOCUMENTED_MODEL_LIST_PRICES_USD_PER_1M.models["gpt-4.1-mini"];
  if (list.input !== EXPECTED_LIST_PRICE.input || list.output !== EXPECTED_LIST_PRICE.output) {
    return {
      ok: false,
      reason: "price_mismatch",
      detail: "Documented list price differs from sealed pack assumptions.",
      observed: { input: list.input, output: list.output },
    };
  }

  const apiKeyConfigured = isEmailStudioIntelligenceApiKeyConfigured();
  if (!apiKeyConfigured) {
    return {
      ok: false,
      reason: "api_key_missing",
      detail:
        "Aipify Intelligence Core credential required (AIPIFY_OPENAI_API_KEY or OPENAI_API_KEY). AIPIFY_KOMPIS_AI_API_KEY is optional legacy alias only — no separate AI runtime.",
    };
  }

  const assumedIn = 800;
  const assumedOut = 400;
  const perRequest = estimateEmailStudioKompisRequestUsd(assumedIn, assumedOut);

  return {
    ok: true,
    profileId: selection.profile_id,
    providerKey: selection.provider_key,
    infrastructureModelAlias: modelAlias,
    providerFamily: "openai_compatible",
    listPriceUsdPer1M: { input: list.input, output: list.output },
    estimatedUsdPerRequest: perRequest,
    estimatedUsdPer1000: Math.round(perRequest * 1000 * 10000) / 10000,
    dailyLimit: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit,
    maxInputTokens: EMAIL_STUDIO_KOMPIS_PAID_YES.maxInputTokens,
    maxOutputTokens: EMAIL_STUDIO_KOMPIS_PAID_YES.maxOutputTokens,
    apiKeyConfigured: true,
  };
}

export type EmailStudioKompisUsageGate =
  | { ok: true; remaining: number; used: number }
  | {
      ok: false;
      reason: "daily_limit" | "concurrency" | "paid_not_activated";
      used: number;
      limit: number;
    };

export function beginEmailStudioKompisPaidUsage(organizationId: string): EmailStudioKompisUsageGate {
  if (!isEmailStudioKompisPaidRuntimeActivated()) {
    return {
      ok: false,
      reason: "paid_not_activated",
      used: 0,
      limit: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit,
    };
  }
  const bucket = bucketFor(organizationId);
  if (bucket.inFlight > 0) {
    return {
      ok: false,
      reason: "concurrency",
      used: bucket.count,
      limit: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit,
    };
  }
  if (bucket.count >= EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit) {
    return {
      ok: false,
      reason: "daily_limit",
      used: bucket.count,
      limit: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit,
    };
  }
  bucket.inFlight += 1;
  return {
    ok: true,
    remaining: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit - bucket.count,
    used: bucket.count,
  };
}

export function commitEmailStudioKompisPaidUsage(input: {
  organizationId: string;
  inputTokens: number;
  outputTokens: number;
}): void {
  const bucket = bucketFor(input.organizationId);
  bucket.inFlight = Math.max(0, bucket.inFlight - 1);
  bucket.count += 1;
  const inTok = Math.min(
    EMAIL_STUDIO_KOMPIS_PAID_YES.maxInputTokens,
    Math.max(0, Math.floor(input.inputTokens)),
  );
  const outTok = Math.min(
    EMAIL_STUDIO_KOMPIS_PAID_YES.maxOutputTokens,
    Math.max(0, Math.floor(input.outputTokens)),
  );
  bucket.inputTokens += inTok;
  bucket.outputTokens += outTok;
  bucket.estimatedUsd += estimateEmailStudioKompisRequestUsd(inTok, outTok);
}

export function releaseEmailStudioKompisPaidUsage(organizationId: string): void {
  const bucket = bucketFor(organizationId);
  bucket.inFlight = Math.max(0, bucket.inFlight - 1);
}

export function getEmailStudioKompisPaidUsageSnapshot(organizationId: string) {
  const bucket = bucketFor(organizationId);
  return {
    organizationId,
    day: new Date().toISOString().slice(0, 10),
    used: bucket.count,
    remaining: Math.max(0, EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit - bucket.count),
    dailyLimit: EMAIL_STUDIO_KOMPIS_PAID_YES.dailyLimit,
    inputTokens: bucket.inputTokens,
    outputTokens: bucket.outputTokens,
    estimatedUsd: Math.round(bucket.estimatedUsd * 1_000_000) / 1_000_000,
    inFlight: bucket.inFlight,
    durableLedger: false as const,
    note: "Process-local Staging counter — durable Core ledger requires separate SQL YES if multi-instance accounting is mandatory.",
  };
}

/** Test-only reset. */
export function resetEmailStudioKompisPaidUsageForTests(): void {
  usageByTenantDay.clear();
}
