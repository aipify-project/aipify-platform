/**
 * Provider document translation under YES_KC_DOC_PAID_TRANSLATION_PROOF_V1.
 * Uses Aipify Intelligence credentials — never logs secrets.
 * Never auto-publishes. Stops at hard cap.
 */

import {
  resolveEmailStudioIntelligenceApiKey,
  resolveEmailStudioIntelligenceBaseUrl,
} from "@/lib/email-studio/intelligence-credentials";
import { extractFinancialTokens, financialTokensPreserved } from "./document-translation";
import {
  assertWithinHardCap,
  estimateTokensFromChars,
  estimateUsdFromTokens,
  isKcDocPaidTranslationYesArmed,
  KC_DOC_PAID_TRANSLATION_YES,
  recordPaidTranslationUsage,
} from "./paid-translation-yes";

export type ProviderDocumentTranslateInput = {
  unitKey: string;
  sourceLocale: string;
  targetLocale: string;
  title: string;
  bodyHtml: string;
};

export type ProviderDocumentTranslateResult =
  | {
      ok: true;
      mode: "provider";
      title: string;
      bodyHtml: string;
      directionHint: "ltr" | "rtl";
      financialTokensPreserved: boolean;
      missingFinancialTokens: string[];
      usage: {
        estimatedUsd: number;
        actualUsd: number;
        inputTokens: number;
        outputTokens: number;
        model: string;
      };
      autoPublished: false;
      mock: false;
    }
  | {
      ok: false;
      code:
        | "yes_not_armed"
        | "api_key_missing"
        | "hard_cap_exceeded"
        | "provider_error"
        | "empty_output"
        | "financial_tokens_lost";
      detail: string;
      remainingUsd?: number;
    };

const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"]);

function directionForLocale(locale: string): "ltr" | "rtl" {
  const base = locale.trim().toLowerCase().split("-")[0] ?? locale;
  return RTL_LOCALES.has(base) ? "rtl" : "ltr";
}

function buildPrompt(input: ProviderDocumentTranslateInput): string {
  return [
    "You are translating a company-owned seller and commission terms document for Aipify.",
    "Preserve every HTML tag structure exactly (h2, p, lists). Translate visible text only.",
    "Do NOT invent, change, or omit financial amounts, currencies, percentages, or qualification rules.",
    "Keep numbers, currency codes (e.g. NOK), and percentages identical to the source.",
    "Do not add marketing claims or legal advice.",
    `Source locale: ${input.sourceLocale}`,
    `Target locale: ${input.targetLocale}`,
    "",
    "Return strict JSON with keys title and bodyHtml only.",
    "",
    `TITLE:\n${input.title}`,
    "",
    `BODY_HTML:\n${input.bodyHtml}`,
  ].join("\n");
}

export async function translateDocumentWithProvider(
  input: ProviderDocumentTranslateInput,
): Promise<ProviderDocumentTranslateResult> {
  if (!isKcDocPaidTranslationYesArmed()) {
    return {
      ok: false,
      code: "yes_not_armed",
      detail: `Set ${KC_DOC_PAID_TRANSLATION_YES.envKey}=true after owner YES ${KC_DOC_PAID_TRANSLATION_YES.token}.`,
    };
  }

  const { apiKey } = resolveEmailStudioIntelligenceApiKey();
  if (!apiKey) {
    return {
      ok: false,
      code: "api_key_missing",
      detail: "AIPIFY_OPENAI_API_KEY or OPENAI_API_KEY required on server.",
    };
  }

  const chars = input.title.length + input.bodyHtml.length;
  const estTokens = estimateTokensFromChars(chars);
  const estimatedUsd = estimateUsdFromTokens(estTokens.input, estTokens.output);
  const cap = assertWithinHardCap(estimatedUsd);
  if (!cap.ok) {
    return {
      ok: false,
      code: "hard_cap_exceeded",
      detail: "Paid translation stopped at owner hard cap.",
      remainingUsd: cap.remainingUsd,
    };
  }

  const baseUrl = resolveEmailStudioIntelligenceBaseUrl().replace(/\/$/, "");
  const model = KC_DOC_PAID_TRANSLATION_YES.providerModelId;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Professional document translator. Preserve HTML, numbers, currencies, and legal meaning. JSON only.",
          },
          { role: "user", content: buildPrompt(input) },
        ],
      }),
    });
  } catch (err) {
    return {
      ok: false,
      code: "provider_error",
      detail: err instanceof Error ? err.message : "provider_fetch_failed",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      code: "provider_error",
      detail: `provider_http_${response.status}`,
    };
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) {
    return { ok: false, code: "empty_output", detail: "provider_empty_content" };
  }

  let parsed: { title?: unknown; bodyHtml?: unknown };
  try {
    parsed = JSON.parse(content) as { title?: unknown; bodyHtml?: unknown };
  } catch {
    return { ok: false, code: "provider_error", detail: "provider_json_parse_failed" };
  }

  const title = typeof parsed.title === "string" ? parsed.title.trim() : "";
  const bodyHtml = typeof parsed.bodyHtml === "string" ? parsed.bodyHtml.trim() : "";
  if (!title || !bodyHtml) {
    return { ok: false, code: "empty_output", detail: "provider_missing_fields" };
  }

  const sourceTokens = extractFinancialTokens(`${input.title}\n${input.bodyHtml}`);
  const preserved = financialTokensPreserved(
    `${input.title}\n${input.bodyHtml}`,
    `${title}\n${bodyHtml}`,
  );
  const missing = sourceTokens.filter((token) => !`${title}\n${bodyHtml}`.includes(token));

  const inputTokens = payload.usage?.prompt_tokens ?? estTokens.input;
  const outputTokens = payload.usage?.completion_tokens ?? estTokens.output;
  const actualUsd = estimateUsdFromTokens(inputTokens, outputTokens);
  const postCap = assertWithinHardCap(actualUsd);
  if (!postCap.ok) {
    return {
      ok: false,
      code: "hard_cap_exceeded",
      detail: "Actual usage would exceed hard cap; result discarded.",
      remainingUsd: postCap.remainingUsd,
    };
  }

  recordPaidTranslationUsage({
    kind: "document",
    unitKey: input.unitKey,
    targetLocale: input.targetLocale,
    estimatedUsd,
    actualUsd,
    inputTokens,
    outputTokens,
  });

  if (!preserved) {
    return {
      ok: false,
      code: "financial_tokens_lost",
      detail: `Missing financial tokens: ${missing.join(", ")}`,
    };
  }

  return {
    ok: true,
    mode: "provider",
    title,
    bodyHtml,
    directionHint: directionForLocale(input.targetLocale),
    financialTokensPreserved: true,
    missingFinancialTokens: [],
    usage: {
      estimatedUsd,
      actualUsd,
      inputTokens,
      outputTokens,
      model,
    },
    autoPublished: false,
    mock: false,
  };
}
