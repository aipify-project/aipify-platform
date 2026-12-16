/**
 * Authenticated Platform/APP/Seller Kompis — grounded model reasoning.
 * Reuses Core Kompis OpenAI-compatible gateway (kompis-operator).
 * Not a parallel engine. Does not touch the frozen Website Kompis public chain.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { requestKompisGroundedTextCompletion } from "@/lib/kompis-operator/grounded-completion";
import type { PlatformKompisWorkspace } from "./scope";

export type GroundedAskReasonerInput = {
  message: string;
  answerLocale: string;
  workspace: PlatformKompisWorkspace;
  pathname: string;
  pageLabel: string;
  retrievalAnswer: string;
  evidenceFacts: string[];
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>;
  supabase?: SupabaseClient;
  organizationId?: string | null;
};

export type GroundedAskReasonerResult =
  | { ok: true; text: string; modelInvoked: true; modelProfile: string }
  | { ok: false; modelInvoked: false; errorCode: string };

function trustedClockIso(): string {
  return new Date().toISOString();
}

function buildSystemPrompt(locale: string, workspace: PlatformKompisWorkspace): string {
  return [
    "You are Aipify Kompis (Buddy in English UI) — a single trusted business companion.",
    "Answer naturally and helpfully from authorized Core evidence and page context.",
    "Never invent products, prices, commissions, licenses, customers, or permissions.",
    "Never expose internal routing terms (capability keys, semantic outcomes, RPC names).",
    "Never claim you executed a write unless an approved tool result is present.",
    "If evidence is missing, say so calmly and suggest the next authorized step.",
    `Respond in locale "${locale}" unless the user clearly asks for another language.`,
    `Workspace: ${workspace}.`,
    "Use first person when natural. Be professional, warm, and concise.",
  ].join("\n");
}

function buildUserPrompt(input: GroundedAskReasonerInput): string {
  const history = input.conversationHistory
    .slice(-6)
    .map((turn) => `${turn.role}: ${turn.content.slice(0, 500)}`)
    .join("\n");
  const evidence =
    input.evidenceFacts.length > 0
      ? input.evidenceFacts.slice(0, 40).join("\n")
      : "(no additional Core evidence facts)";
  const retrieval = input.retrievalAnswer.trim().slice(0, 3500) || "(no retrieval draft)";

  return [
    `Trusted server time (UTC): ${trustedClockIso()}`,
    `Current page path: ${input.pathname}`,
    `Current page label: ${input.pageLabel}`,
    "",
    "Authorized Core / retrieval draft (facts only — rewrite naturally, do not dump raw keys):",
    retrieval,
    "",
    "Additional authorized evidence lines:",
    evidence,
    "",
    history ? `Recent conversation:\n${history}\n` : "",
    `User question:\n${input.message.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Invoke the existing Core grounded completion after retrieval.
 * Fail closed to the retrieval draft when the provider is unavailable.
 */
export async function reasonAuthenticatedKompisAsk(
  input: GroundedAskReasonerInput,
): Promise<GroundedAskReasonerResult> {
  const completion = await requestKompisGroundedTextCompletion({
    system: buildSystemPrompt(input.answerLocale, input.workspace),
    user: buildUserPrompt(input),
    supabase: input.supabase,
    organizationId: input.organizationId ?? null,
    // Meter when we have both a client and an organization; otherwise optional.
    costControls:
      input.supabase && input.organizationId ? "required" : "optional",
  });

  if (!completion.ok || !completion.text.trim()) {
    return {
      ok: false,
      modelInvoked: false,
      errorCode: completion.ok ? "empty_completion" : completion.errorCode,
    };
  }

  return {
    ok: true,
    text: completion.text.trim(),
    modelInvoked: true,
    modelProfile: completion.modelProfile,
  };
}
