/**
 * Communication translation administration (Agent 3 Language Center).
 * Coordinates FAQ/article locale metadata with Agent 5 without owning knowledge publish.
 */

import { CORE_LOCALES, EXTENDED_LOCALES } from "@/lib/i18n/config";
import {
  AGENT5_SHARED_LOCALE_CONTRACT,
  buildSourceFingerprint,
  detectTranslationFreshness,
  hashSourceText,
} from "./translation-status";
import type { TranslationUnitRecord, TranslationUnitStatus } from "./types";

const COMMUNICATION_LOCALE_TAG_FORMAT =
  /^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$/i;

export const COMMUNICATION_TRANSLATION_ADMIN_VERSION = "1.0.0" as const;

export const COMMUNICATION_TRANSLATION_NAMESPACES = [
  "platform.emailStudio",
  "platform.communications",
  "platform.controlCenter",
  "emails.system",
  "emails.newsletter",
  "customerApp.notifications",
] as const;

export type CommunicationTranslationAdminRow = {
  namespace: string;
  key: string;
  sourceLocale: string;
  targetLocale: string;
  status: TranslationUnitStatus;
  sourceHash: string;
  approvalState: "draft" | "reviewed" | "approved" | "published";
  knowledgePublishOwnedByA5: true;
};

export function communicationLocales(requested?: readonly string[]): readonly string[] {
  const bootstrap = [...CORE_LOCALES, ...EXTENDED_LOCALES];
  if (!requested?.length) return bootstrap;
  const seen = new Set<string>();
  const locales: string[] = [];
  for (const raw of ["en", ...requested]) {
    const tag = raw.trim().toLowerCase();
    if (!tag || seen.has(tag)) continue;
    if (!(bootstrap as readonly string[]).includes(tag) && !COMMUNICATION_LOCALE_TAG_FORMAT.test(tag)) {
      continue;
    }
    seen.add(tag);
    locales.push(tag);
  }
  return locales.length > 0 ? locales : bootstrap;
}

export function buildCommunicationTranslationMatrix(input: {
  namespace: (typeof COMMUNICATION_TRANSLATION_NAMESPACES)[number];
  keys: readonly { key: string; sourceText: string }[];
  units?: readonly TranslationUnitRecord[];
  locales?: readonly string[];
}): readonly CommunicationTranslationAdminRow[] {
  const rows: CommunicationTranslationAdminRow[] = [];
  const locales = communicationLocales(input.locales);
  for (const item of input.keys) {
    const fingerprint = buildSourceFingerprint({
      namespace: input.namespace,
      key: item.key,
      sourceLocaleId: "en",
      sourceVersion: "1",
      sourceText: item.sourceText,
    });
    for (const locale of locales) {
      if (locale === "en") {
        rows.push({
          namespace: input.namespace,
          key: item.key,
          sourceLocale: "en",
          targetLocale: "en",
          status: "approved",
          sourceHash: fingerprint.sourceHash,
          approvalState: "published",
          knowledgePublishOwnedByA5: true,
        });
        continue;
      }
      const unit = input.units?.find(
        (u) =>
          u.source.namespace === input.namespace &&
          u.source.key === item.key &&
          u.localeId === locale,
      );
      const status = unit
        ? detectTranslationFreshness({ unit, currentSource: fingerprint })
        : "missing";
      rows.push({
        namespace: input.namespace,
        key: item.key,
        sourceLocale: "en",
        targetLocale: locale,
        status,
        sourceHash: fingerprint.sourceHash,
        approvalState:
          status === "approved" || status === "published"
            ? "approved"
            : status === "missing"
              ? "draft"
              : "reviewed",
        knowledgePublishOwnedByA5: true,
      });
    }
  }
  return rows;
}

export function communicationTranslationCompleteness(
  rows: readonly CommunicationTranslationAdminRow[],
  locales: readonly string[] = communicationLocales(),
): {
  total: number;
  missing: number;
  stale: number;
  approved: number;
  completenessPercent: number;
  locales: readonly string[];
  agent5Contract: typeof AGENT5_SHARED_LOCALE_CONTRACT;
} {
  const missing = rows.filter((r) => r.status === "missing").length;
  const stale = rows.filter((r) => r.status === "stale").length;
  const approved = rows.filter(
    (r) => r.status === "approved" || r.status === "published",
  ).length;
  const total = rows.length;
  return {
    total,
    missing,
    stale,
    approved,
    completenessPercent: total === 0 ? 0 : Math.round((approved / total) * 10000) / 100,
    locales,
    agent5Contract: AGENT5_SHARED_LOCALE_CONTRACT,
  };
}

export function hashCommunicationSource(text: string): string {
  return hashSourceText(text);
}
