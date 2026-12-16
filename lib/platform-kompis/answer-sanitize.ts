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

/** Internal evidence / telemetry keys that must never appear in customer copy. */
const EVIDENCE_FACT_KEYS = [
  "agreement_plan",
  "owned_products",
  "catalog_listing",
  "catalog_product",
  "sales_partner_product",
  "design_pack",
  "page_path",
  "trusted_server_time_utc",
  "trusted_local_clock",
  "trusted_timezone",
  "trusted_server_instant_utc_reference_only",
  "public_catalog",
  "public_seller",
  "seller_guidance",
  "authorized_route",
  "authorized_platform_route",
  "sellers_pending_approval_count",
  "sellers_approved_count",
  "sellers_active_estimate_count",
  "sellers_total",
  "seller_status_definition",
  "partners_by_status_json",
  "kompis_web_standard_monthly",
  "kompis_web_pro_monthly",
  "kompis_web_monthly_price_difference",
  "extra_domain_price",
  "seller_product",
  "commission_calc",
  "platform_sellers_overview",
  "seller_partner_overview",
  "capability_key",
  "intent_unresolved",
  "semantic_outcome",
] as const;

const EVIDENCE_FACT_KEY_ALT = EVIDENCE_FACT_KEYS.join("|");
const EVIDENCE_FACT_KEY_TEST = new RegExp(`\\b(?:${EVIDENCE_FACT_KEY_ALT})\\s*:`, "i");
const EVIDENCE_FACT_PREFIX = new RegExp(
  `^(?:\\s*(?:${EVIDENCE_FACT_KEY_ALT})\\s*:[^\\n]*)+`,
  "i",
);

function stripAuthorizedEvidenceDump(text: string): string {
  // Drop whole paragraphs that are Core evidence dumps (model/retrieval leakage).
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .filter((block) => !EVIDENCE_FACT_KEY_TEST.test(block));
  let out = blocks.join("\n\n");
  // Also strip a leading inline key dump on the first remaining paragraph.
  out = out.replace(EVIDENCE_FACT_PREFIX, "").trim();
  return out;
}

export function sanitizeKompisAnswerText(text: string): string {
  if (!text) return text;
  let out = stripAuthorizedEvidenceDump(text)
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
