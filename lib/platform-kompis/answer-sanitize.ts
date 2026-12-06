/**
 * Strip developer/RPC identifiers from customer-facing Kompis answers.
 * Never invent facts — only remove technical identifiers that must not appear in UI.
 */

const RPC_LIKE =
  /\b(?:get|set|list|filter|create|update|delete|upsert|invoke|call|rpc)_[a-z][a-z0-9_]{2,}\b/gi;
const INTERNAL_FN =
  /\b_[a-z][a-z0-9_]{4,}\b/g;
const MULTI_SNAKE =
  /\b(?:platform|knowledge|kompis|filter|retrieve|assert)_[a-z0-9_]{6,}\b/gi;

export function looksLikeRpcIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (RPC_LIKE.test(trimmed)) return true;
  RPC_LIKE.lastIndex = 0;
  if (INTERNAL_FN.test(trimmed) && trimmed.includes("_")) return true;
  INTERNAL_FN.lastIndex = 0;
  if (/^[a-z]+(?:_[a-z0-9]+){2,}$/i.test(trimmed) && /^(get_|set_|list_|filter_|_)/i.test(trimmed)) {
    return true;
  }
  return false;
}

/** Unreplaced i18n/template tokens must never reach customers as “facts”. */
export function containsUnresolvedTemplatePlaceholders(text: string): boolean {
  return /\{[a-zA-Z][a-zA-Z0-9_]*\}/.test(text);
}

export function sanitizeKompisAnswerText(text: string): string {
  if (!text) return text;
  let out = text
    .replace(RPC_LIKE, "")
    .replace(INTERNAL_FN, "")
    .replace(MULTI_SNAKE, "");
  // Collapse leftover punctuation/spacing from removals.
  out = out
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\(\s*\)/g, "")
    .replace(/:\s*$/gm, "")
    .trim();
  return out;
}

export function sanitizeKompisSourceLabel(label: string, fallback: string): string {
  const trimmed = label.trim();
  if (!trimmed || looksLikeRpcIdentifier(trimmed)) return fallback;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}
