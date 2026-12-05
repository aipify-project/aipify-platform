/**
 * Paid Email Studio assist completion via Aipify Intelligence selection.
 * Infrastructure leaf reuses openai-compatible chat completions (gpt-4.1-mini)
 * under managed-balanced — not a separate Email Studio AI product runtime.
 */

import "server-only";

import {
  EMAIL_STUDIO_KOMPIS_PAID_YES,
  beginEmailStudioKompisPaidUsage,
  commitEmailStudioKompisPaidUsage,
  estimateEmailStudioKompisRequestUsd,
  preflightEmailStudioKompisPaidRouting,
  releaseEmailStudioKompisPaidUsage,
} from "./kompis-paid";
import type { EmailStudioKompisAction } from "./kompis-assist";

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

function readApiKey(): string | null {
  const key =
    process.env.AIPIFY_KOMPIS_AI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    "";
  return key.length > 0 ? key : null;
}

function readBaseUrl(): string {
  return process.env.AIPIFY_KOMPIS_AI_BASE_URL?.trim() || DEFAULT_BASE_URL;
}

function buildSystemPrompt(action: EmailStudioKompisAction, targetLocale?: string): string {
  const locale = (targetLocale ?? "en").trim() || "en";
  const base =
    "You are Aipify Intelligence assisting with Sales Partner email drafts. " +
    "Return only the improved draft text. Preserve {{placeholders}} exactly. " +
    "Never invent prices, personal data, or remove the Product of Aipify footer. " +
    "Draft only — do not claim the email was sent.";
  switch (action) {
    case "improve_text":
      return `${base} Improve clarity and grammar for locale=${locale}.`;
    case "translate":
      return `${base} Translate the draft into locale=${locale}. Keep placeholders.`;
    case "more_professional":
      return `${base} Make the tone more professional for locale=${locale}.`;
    case "more_personal":
      return `${base} Make the tone warmer and more personal for locale=${locale}.`;
    case "shorter":
      return `${base} Shorten the draft while keeping the key message for locale=${locale}.`;
    case "propose_subject":
      return `${base} Propose a concise email subject line (max 80 chars) for locale=${locale}.`;
    default:
      return base;
  }
}

export type EmailStudioKompisPaidCompletion =
  | {
      ok: true;
      text: string;
      modelAlias: string;
      profileId: string;
      providerKey: string;
      inputTokens: number;
      outputTokens: number;
      estimatedUsd: number;
      latencyMs: number;
    }
  | {
      ok: false;
      reason: string;
      detail?: string;
      preflight?: ReturnType<typeof preflightEmailStudioKompisPaidRouting>;
    };

export async function completeEmailStudioKompisPaidAssist(input: {
  organizationId: string;
  action: EmailStudioKompisAction;
  text: string;
  targetLocale?: string;
}): Promise<EmailStudioKompisPaidCompletion> {
  const preflight = preflightEmailStudioKompisPaidRouting();
  if (!preflight.ok) {
    return {
      ok: false,
      reason: preflight.reason,
      detail: preflight.detail,
      preflight,
    };
  }

  const usageGate = beginEmailStudioKompisPaidUsage(input.organizationId);
  if (!usageGate.ok) {
    return {
      ok: false,
      reason: usageGate.reason,
      detail: `used=${usageGate.used} limit=${usageGate.limit}`,
      preflight,
    };
  }

  const apiKey = readApiKey();
  if (!apiKey) {
    releaseEmailStudioKompisPaidUsage(input.organizationId);
    return { ok: false, reason: "api_key_missing", preflight };
  }

  const baseUrl = readBaseUrl();
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: preflight.infrastructureModelAlias,
        temperature: 0,
        max_tokens: Math.min(800, EMAIL_STUDIO_KOMPIS_PAID_YES.maxOutputTokens),
        messages: [
          {
            role: "system",
            content: buildSystemPrompt(input.action, input.targetLocale),
          },
          {
            role: "user",
            content: input.text.slice(0, EMAIL_STUDIO_KOMPIS_PAID_YES.maxInputTokens * 4),
          },
        ],
      }),
    });

    const json = (await response.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      error?: { message?: string };
    };

    if (!response.ok) {
      releaseEmailStudioKompisPaidUsage(input.organizationId);
      return {
        ok: false,
        reason: "provider_http_error",
        detail: json.error?.message ?? `http_${response.status}`,
        preflight,
      };
    }

    const text = String(json.choices?.[0]?.message?.content ?? "").trim();
    if (!text) {
      releaseEmailStudioKompisPaidUsage(input.organizationId);
      return { ok: false, reason: "empty_completion", preflight };
    }

    const inputTokens = Math.min(
      EMAIL_STUDIO_KOMPIS_PAID_YES.maxInputTokens,
      Number(json.usage?.prompt_tokens ?? 0) || Math.ceil(input.text.length / 4),
    );
    const outputTokens = Math.min(
      EMAIL_STUDIO_KOMPIS_PAID_YES.maxOutputTokens,
      Number(json.usage?.completion_tokens ?? 0) || Math.ceil(text.length / 4),
    );

    commitEmailStudioKompisPaidUsage({
      organizationId: input.organizationId,
      inputTokens,
      outputTokens,
    });

    return {
      ok: true,
      text,
      modelAlias: preflight.infrastructureModelAlias,
      profileId: preflight.profileId,
      providerKey: preflight.providerKey,
      inputTokens,
      outputTokens,
      estimatedUsd: estimateEmailStudioKompisRequestUsd(inputTokens, outputTokens),
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    releaseEmailStudioKompisPaidUsage(input.organizationId);
    return {
      ok: false,
      reason: "provider_exception",
      detail: error instanceof Error ? error.message : String(error),
      preflight,
    };
  } finally {
    clearTimeout(timer);
  }
}
