import "server-only";
import {
  resolveEmailStudioIntelligenceApiKey,
  resolveEmailStudioIntelligenceBaseUrl,
} from "@/lib/email-studio/intelligence-credentials";
import {
  estimateTokensFromChars,
  estimateUsdFromTokens,
} from "@/lib/kompis-document/paid-translation-yes";

/**
 * FAQ/article translation uses the established Aipify Intelligence credential path.
 * The earlier document proof YES is not reused as bulk knowledge authorization.
 */
export const KC_KNOWLEDGE_TRANSLATION_PAID_YES = {
  token: "YES_KC_FAQ_ARTICLE_TRANSLATION_PAID_V1",
  envKey: "AIPIFY_KC_FAQ_ARTICLE_TRANSLATION_PAID_V1",
  hardCapUsd: 1.0,
  neverAutoPublish: true as const,
  maxUnitsPerStart: 20,
} as const;

export function isKnowledgeTranslationPaidArmed(): boolean {
  return process.env[KC_KNOWLEDGE_TRANSLATION_PAID_YES.envKey] === "true";
}

export async function translateKnowledgeUnitWithProvider(input: {
  sourceLocale: string;
  targetLocale: string;
  title: string;
  body: string;
}): Promise<
  | { ok: true; title: string; body: string; estimatedUsd: number }
  | { ok: false; code: string }
> {
  if (!isKnowledgeTranslationPaidArmed()) {
    return { ok: false, code: "paid_translation_not_armed" };
  }
  const { apiKey } = resolveEmailStudioIntelligenceApiKey();
  if (!apiKey) return { ok: false, code: "api_key_missing" };

  const chars = input.title.length + input.body.length;
  const tokens = estimateTokensFromChars(chars);
  const estimatedUsd = estimateUsdFromTokens(tokens.input, tokens.output);
  if (estimatedUsd > KC_KNOWLEDGE_TRANSLATION_PAID_YES.hardCapUsd) {
    return { ok: false, code: "hard_cap_exceeded" };
  }

  const baseUrl = resolveEmailStudioIntelligenceBaseUrl().replace(/\/$/, "");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Translate knowledge FAQ/article fields. Preserve names, numbers, currencies, URLs, lists, and markup. Do not translate URLs. Return JSON {title, body} only.",
          },
          {
            role: "user",
            content: `SOURCE_LOCALE: ${input.sourceLocale}\nTARGET_LOCALE: ${input.targetLocale}\nTITLE:\n${input.title}\n\nBODY:\n${input.body}`,
          },
        ],
      }),
    });
  } catch {
    return { ok: false, code: "provider_error" };
  }
  if (!response.ok) return { ok: false, code: `provider_http_${response.status}` };
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) return { ok: false, code: "provider_empty" };
  try {
    const parsed = JSON.parse(content) as { title?: unknown; body?: unknown };
    const title = typeof parsed.title === "string" ? parsed.title.trim() : "";
    const body = typeof parsed.body === "string" ? parsed.body.trim() : "";
    if (!title || !body) return { ok: false, code: "provider_invalid" };
    return { ok: true, title, body, estimatedUsd };
  } catch {
    return { ok: false, code: "provider_invalid" };
  }
}
