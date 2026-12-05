/**
 * Shared source version / hash + translation unit status for Agent 3 ↔ Agent 5.
 */

import { createHash } from "node:crypto";
import type {
  SourceContentFingerprint,
  TranslationUnitRecord,
  TranslationUnitStatus,
} from "./types";
import { TRANSLATION_UNIT_STATUSES } from "./types";

export function isTranslationUnitStatus(value: string): value is TranslationUnitStatus {
  return (TRANSLATION_UNIT_STATUSES as readonly string[]).includes(value);
}

/** Normalize text before hashing so trivial whitespace does not thrash stale detection. */
export function normalizeSourceTextForHash(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
}

export function hashSourceText(text: string): string {
  return createHash("sha256").update(normalizeSourceTextForHash(text), "utf8").digest("hex");
}

export function buildSourceFingerprint(input: {
  namespace: string;
  key: string;
  sourceLocaleId: string;
  sourceVersion: string;
  sourceText: string;
}): SourceContentFingerprint {
  return {
    namespace: input.namespace,
    key: input.key,
    sourceLocaleId: input.sourceLocaleId,
    sourceVersion: input.sourceVersion,
    sourceHash: hashSourceText(input.sourceText),
  };
}

export function detectTranslationFreshness(input: {
  unit: TranslationUnitRecord;
  currentSource: SourceContentFingerprint;
}): TranslationUnitStatus {
  if (input.unit.locked) return "locked";
  if (input.unit.status === "archived") return "archived";
  if (!input.unit.translatedHash || input.unit.status === "missing") return "missing";
  if (
    input.unit.source.sourceHash !== input.currentSource.sourceHash ||
    input.unit.source.sourceVersion !== input.currentSource.sourceVersion
  ) {
    return "stale";
  }
  return input.unit.status;
}

/**
 * Stable knowledge object family id — links language versions without duplicating
 * publication scope. Prefer an existing UUID; otherwise derive from namespace+key.
 */
export function resolveKnowledgeObjectFamilyId(input: {
  existingFamilyId?: string | null;
  namespace: string;
  stableKey: string;
}): string {
  if (input.existingFamilyId && input.existingFamilyId.trim()) {
    return input.existingFamilyId.trim();
  }
  return createHash("sha256")
    .update(`${input.namespace}::${input.stableKey}`, "utf8")
    .digest("hex")
    .slice(0, 32);
}

/**
 * Agent 5 Production knowledge identity uses `external_id` on
 * `knowledge_evolution_articles` (+ locale rows in knowledge_evolution_localizations).
 * Do not apply legacy Website Kompis FAQ `translation_group_id` candidates unless
 * separately verified necessary and compatible.
 */
export const AGENT5_SHARED_LOCALE_CONTRACT = {
  ownerAgents: ["agent_3_communication_language", "agent_5_kompis"] as const,
  localeIdField: "locale",
  /** Production knowledge identity (Agent 5 category identity Core). */
  familyIdField: "external_id",
  /** Legacy Website FAQ candidate only — NOT required when external_id is live. */
  legacyWebsiteFaqFamilyField: "translation_group_id",
  legacyWebsiteFaqCandidatesNotApplied: [
    "docs/platform/NOT_APPLIED_website_kompis_faq_locale_family_v1.sql",
    "docs/platform/NOT_APPLIED_website_kompis_faq_locale_family_link_v1.sql",
  ] as const,
  sourceVersionField: "source_version",
  sourceHashField: "source_hash",
  translationStatusField: "translation_status",
  statuses: TRANSLATION_UNIT_STATUSES,
  competingSqlLocaleRegistryForbidden: true,
  authoritativeModules: [
    "lib/i18n/config.ts",
    "lib/i18n/customer-active-locale-registry.ts",
    "lib/global-language-center/locale-registry.ts",
    "lib/global-language-center/translation-status.ts",
    "docs/platform/sql-candidates/20261205193000_platform_knowledge_category_identity_core_v1.sql",
  ] as const,
} as const;
