/**
 * Fail-closed privacy gate before global learning export / model input.
 * Pseudonymization is not anonymization — uncertain cleaning stops export.
 */

const SECRET_PATTERNS: RegExp[] = [
  /\b(?:sk|pk|rk|api)[_-][a-z0-9]{16,}\b/i,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*\b/,
  /\b(?:password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S+/i,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/,
];

const CONTACT_PATTERNS: RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b(?:\+|00)?\d{8,15}\b/,
];

const PRIVATE_URL_PATTERNS: RegExp[] = [
  /https?:\/\/[^\s]+(?:token|key|secret|auth)=[^\s]+/i,
  /https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)/i,
];

export type PrivacyGateResult =
  | { ok: true; cleaned: string }
  | { ok: false; reason: "secret" | "contact" | "private_url" | "empty" | "too_long" };

const MAX_LEARNING_TEXT = 500;

export function gateTextForGlobalLearning(raw: string): PrivacyGateResult {
  const text = raw.trim();
  if (!text) return { ok: false, reason: "empty" };
  if (text.length > MAX_LEARNING_TEXT) return { ok: false, reason: "too_long" };
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) return { ok: false, reason: "secret" };
  }
  for (const pattern of CONTACT_PATTERNS) {
    if (pattern.test(text)) return { ok: false, reason: "contact" };
  }
  for (const pattern of PRIVATE_URL_PATTERNS) {
    if (pattern.test(text)) return { ok: false, reason: "private_url" };
  }
  return { ok: true, cleaned: text };
}

export function assertNoSupportSecretStoreAccess(): false {
  // Kompis never receives Support secret-store access, including via tools.
  return false;
}
