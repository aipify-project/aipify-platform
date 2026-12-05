/**
 * Email Studio paid assist credentials — reuse Aipify Intelligence Core secrets.
 * No separate Email Studio AI subscription or isolated Kompis-only key required.
 *
 * Preference order (first non-empty wins):
 * 1. AIPIFY_OPENAI_API_KEY — Intelligence / translation provider contract
 * 2. OPENAI_API_KEY — existing shared Core provider credential on Preview/Production
 * 3. AIPIFY_KOMPIS_AI_API_KEY — optional legacy alias only (not a second runtime)
 */

const DEFAULT_OPENAI_COMPAT_BASE_URL = "https://api.openai.com/v1";

export const EMAIL_STUDIO_INTELLIGENCE_CREDENTIAL_ENVS = [
  "AIPIFY_OPENAI_API_KEY",
  "OPENAI_API_KEY",
  "AIPIFY_KOMPIS_AI_API_KEY",
] as const;

export type EmailStudioIntelligenceCredentialSource =
  | (typeof EMAIL_STUDIO_INTELLIGENCE_CREDENTIAL_ENVS)[number]
  | null;

export function resolveEmailStudioIntelligenceApiKey(): {
  apiKey: string | null;
  source: EmailStudioIntelligenceCredentialSource;
} {
  for (const name of EMAIL_STUDIO_INTELLIGENCE_CREDENTIAL_ENVS) {
    const value = process.env[name]?.trim();
    if (value) {
      return { apiKey: value, source: name };
    }
  }
  return { apiKey: null, source: null };
}

export function isEmailStudioIntelligenceApiKeyConfigured(): boolean {
  return resolveEmailStudioIntelligenceApiKey().apiKey != null;
}

/** OpenAI-compatible base URL — optional Kompis override, else Intelligence default. */
export function resolveEmailStudioIntelligenceBaseUrl(): string {
  return (
    process.env.AIPIFY_KOMPIS_AI_BASE_URL?.trim() ||
    process.env.AIPIFY_OPENAI_BASE_URL?.trim() ||
    DEFAULT_OPENAI_COMPAT_BASE_URL
  );
}
