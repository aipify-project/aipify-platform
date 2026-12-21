/**
 * Email Studio Kompis assistance — draft suggestions only.
 * Routes through Aipify Intelligence profile selection (email_draft).
 * Paid provider execution stays fail-closed until exact owner YES.
 * Never auto-publishes, sends, or mutates customer Kompis chat runtime.
 */

import { selectModelProfile } from "@/lib/intelligence/router";
import {
  EMAIL_STUDIO_KOMPIS_PAID_COMPILE_TIME,
  isEmailStudioKompisPaidRuntimeActivated,
  preflightEmailStudioKompisPaidRouting,
} from "./kompis-paid";

export const EMAIL_STUDIO_KOMPIS_ACTIONS = [
  "improve_text",
  "translate",
  "more_professional",
  "more_personal",
  "shorter",
  "propose_subject",
] as const;

export type EmailStudioKompisAction = (typeof EMAIL_STUDIO_KOMPIS_ACTIONS)[number];

/** Compile-time remains false — Staging runtime arm via EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED env. */
export const EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED = EMAIL_STUDIO_KOMPIS_PAID_COMPILE_TIME;

export type EmailStudioKompisSuggestion = {
  action: EmailStudioKompisAction;
  field: "subject" | "body" | "heading" | "signature";
  original: string;
  suggested: string;
  provider: "mock" | "aipify_intelligence";
  paidCall: boolean;
  paidActivated: boolean;
  modelProfileId: string | null;
  intelligenceTask: "email_draft";
  preservesPlaceholders: true;
  preservesFooter: true;
  note:
    | "mock_local_draft"
    | "paid_provider_blocked"
    | "paid_provider_ready"
    | "paid_provider_executed";
  estimatedUsd?: number | null;
  infrastructureModelAlias?: string | null;
};

const PLACEHOLDER_RE = /\{\{\s*[a-zA-Z0-9_]+\s*\}\}/g;

function extractPlaceholders(text: string): string[] {
  return text.match(PLACEHOLDER_RE) ?? [];
}

function restorePlaceholders(suggested: string, original: string): string {
  const placeholders = extractPlaceholders(original);
  if (placeholders.length === 0) return suggested;
  let out = suggested;
  for (const token of placeholders) {
    if (!out.includes(token)) {
      out = `${out} ${token}`.trim();
    }
  }
  return out;
}

function mockTransform(
  action: EmailStudioKompisAction,
  original: string,
  targetLocale?: string,
): string {
  switch (action) {
    case "improve_text": {
      let suggested = original ? original.replace(/\s+/g, " ").replace(/\s+([.!?])/g, "$1") : original;
      if (suggested && !/[.!?]$/.test(suggested)) suggested = `${suggested}.`;
      return suggested;
    }
    case "translate": {
      const locale = (targetLocale ?? "").trim();
      if (!original) return original;
      return locale ? `[${locale.toUpperCase()} draft] ${original}` : original;
    }
    case "more_professional":
      return original
        ? original.replace(/\bhey\b/gi, "Hello").replace(/\bthanks\b/gi, "Thank you")
        : original;
    case "more_personal":
      return original
        ? original.replace(/\bDear\b/g, "Hi").replace(/\bregards\b/gi, "warm regards")
        : original;
    case "shorter": {
      const sentences = original.split(/(?<=[.!?])\s+/).filter(Boolean);
      return sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(" ");
    }
    case "propose_subject":
      return original
        ? original.split(/[.!?]/)[0]!.trim().slice(0, 80)
        : "Update from your sales partner program";
    default:
      return original;
  }
}

/**
 * Sync assist entry — mock unless Staging paid runtime is armed.
 * Paid HTTP execution is async via completeEmailStudioKompisPaidAssist (server route).
 */
export function buildEmailStudioKompisSuggestion(input: {
  action: EmailStudioKompisAction;
  field: EmailStudioKompisSuggestion["field"];
  text: string;
  targetLocale?: string;
  paidSuggestionText?: string | null;
  paidCallExecuted?: boolean;
  estimatedUsd?: number | null;
  infrastructureModelAlias?: string | null;
}): EmailStudioKompisSuggestion {
  const original = input.text.trim();
  const selection = selectModelProfile({ task: "email_draft" });
  const paidActivated = isEmailStudioKompisPaidRuntimeActivated();

  if (!paidActivated) {
    const suggested = restorePlaceholders(
      mockTransform(input.action, original, input.targetLocale),
      original,
    );
    return {
      action: input.action,
      field: input.field,
      original,
      suggested,
      provider: "mock",
      paidCall: false,
      paidActivated: false,
      modelProfileId: selection?.profile_id ?? null,
      intelligenceTask: "email_draft",
      preservesPlaceholders: true,
      preservesFooter: true,
      note: "mock_local_draft",
      estimatedUsd: null,
      infrastructureModelAlias: null,
    };
  }

  if (input.paidCallExecuted && input.paidSuggestionText) {
    return {
      action: input.action,
      field: input.field,
      original,
      suggested: restorePlaceholders(input.paidSuggestionText, original),
      provider: "aipify_intelligence",
      paidCall: true,
      paidActivated: true,
      modelProfileId: selection?.profile_id ?? null,
      intelligenceTask: "email_draft",
      preservesPlaceholders: true,
      preservesFooter: true,
      note: "paid_provider_executed",
      estimatedUsd: input.estimatedUsd ?? null,
      infrastructureModelAlias: input.infrastructureModelAlias ?? null,
    };
  }

  const preflight = preflightEmailStudioKompisPaidRouting();
  if (!preflight.ok) {
    return {
      action: input.action,
      field: input.field,
      original,
      suggested: restorePlaceholders(
        mockTransform(input.action, original, input.targetLocale),
        original,
      ),
      provider: "mock",
      paidCall: false,
      paidActivated: true,
      modelProfileId: selection?.profile_id ?? null,
      intelligenceTask: "email_draft",
      preservesPlaceholders: true,
      preservesFooter: true,
      note: "paid_provider_blocked",
      estimatedUsd: null,
      infrastructureModelAlias: null,
    };
  }

  return {
    action: input.action,
    field: input.field,
    original,
    suggested: original,
    provider: "aipify_intelligence",
    paidCall: false,
    paidActivated: true,
    modelProfileId: selection?.profile_id ?? null,
    intelligenceTask: "email_draft",
    preservesPlaceholders: true,
    preservesFooter: true,
    note: "paid_provider_ready",
    estimatedUsd: preflight.estimatedUsdPerRequest,
    infrastructureModelAlias: preflight.infrastructureModelAlias,
  };
}

export function emailStudioKompisProviderContract() {
  const selection = selectModelProfile({ task: "email_draft" });
  const paidActivated = isEmailStudioKompisPaidRuntimeActivated();
  const preflight = paidActivated ? preflightEmailStudioKompisPaidRouting() : null;
  return {
    actions: EMAIL_STUDIO_KOMPIS_ACTIONS,
    paidActivated,
    compileTimePaidActivated: EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED,
    intelligenceTask: "email_draft" as const,
    selectedProfileId: selection?.profile_id ?? null,
    providerKey: selection?.provider_key ?? null,
    executesPaidCalls: Boolean(paidActivated && preflight && preflight.ok),
    mutatesCustomerKompisRuntime: false,
    routing: preflight,
  };
}
