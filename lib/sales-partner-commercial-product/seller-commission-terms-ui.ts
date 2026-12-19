/**
 * Client-safe seller commission terms helpers.
 * No node:crypto / server-only leaves — safe for Turbopack client panels.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";
import {
  sanitizeSellerCommissionTermsHtml,
  sellerCommissionTermsBodyIsEmpty,
} from "./seller-commission-terms-sanitize";

const WRITES_COMPILE = false;
export const SELLER_COMMISSION_TERMS_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "SELLER_COMMISSION_TERMS_WRITES_ACTIVATED",
  WRITES_COMPILE,
);

export const SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS = [
  "seller_relationship",
  "commission_and_qualification",
  "settlement_and_payouts",
  "refunds_and_cancellations",
  "marketing_rules",
  "termination",
  "other_conditions",
] as const;

export type SellerCommissionTermsStarterSectionKey =
  (typeof SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS)[number];

export type SellerCommissionTermsStatus = "draft" | "published" | "superseded";

export type SellerCommissionTermsDocument = {
  documentId: string | null;
  organizationId: string | null;
  sellerProgramId: string | null;
  language: string;
  title: string;
  bodyHtml: string;
  status: SellerCommissionTermsStatus;
  version: number | null;
  versionId: string | null;
  contentHash: string | null;
  effectiveAt: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  companyDisplayName: string | null;
  companyLogoUrl: string | null;
};

export type SellerCommissionTermsPublicView = {
  organizationId: string;
  programId: string;
  companyDisplayName: string;
  companyLogoPath: string | null;
  versionId: string;
  versionNumber: number;
  locale: string;
  title: string;
  bodyHtmlSanitized: string;
  contentHash: string;
  publishedAt: string;
  effectiveAt: string;
};

function pickString(
  row: Record<string, unknown>,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function pickNumber(
  row: Record<string, unknown>,
  ...keys: string[]
): number | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

export function emptySellerCommissionTermsDocument(
  language = "en",
): SellerCommissionTermsDocument {
  return {
    documentId: null,
    organizationId: null,
    sellerProgramId: null,
    language,
    title: "",
    bodyHtml: "",
    status: "draft",
    version: null,
    versionId: null,
    contentHash: null,
    effectiveAt: null,
    publishedAt: null,
    updatedAt: null,
    companyDisplayName: null,
    companyLogoUrl: null,
  };
}

export function parseSellerCommissionTermsDocument(
  raw: unknown,
): SellerCommissionTermsDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const title = pickString(row, "title");
  if (!title) return null;
  const statusRaw = pickString(row, "status") ?? "draft";
  const status: SellerCommissionTermsStatus =
    statusRaw === "published" || statusRaw === "superseded"
      ? statusRaw
      : "draft";
  const bodyHtml =
    pickString(row, "bodyHtml", "body_html_sanitized", "body_html") ?? "";
  return {
    documentId: pickString(row, "documentId", "document_id"),
    organizationId: pickString(row, "organizationId", "organization_id"),
    sellerProgramId: pickString(row, "sellerProgramId", "program_id", "seller_program_id"),
    language: pickString(row, "language", "locale") ?? "en",
    title,
    bodyHtml: sanitizeSellerCommissionTermsHtml(bodyHtml),
    status,
    version: pickNumber(row, "version", "version_number"),
    versionId: pickString(row, "versionId", "version_id"),
    contentHash: pickString(row, "contentHash", "content_hash"),
    effectiveAt: pickString(row, "effectiveAt", "effective_at"),
    publishedAt: pickString(row, "publishedAt", "published_at"),
    updatedAt: pickString(row, "updatedAt", "updated_at"),
    companyDisplayName: pickString(row, "companyDisplayName", "company_display_name"),
    companyLogoUrl: pickString(row, "companyLogoUrl", "company_logo_path", "company_logo_url"),
  };
}

export function parseSellerCommissionTermsPublicView(
  raw: unknown,
): SellerCommissionTermsPublicView | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const versionId = pickString(row, "versionId", "version_id");
  if (!versionId) return null;
  return {
    organizationId: pickString(row, "organizationId", "organization_id") ?? "",
    programId: pickString(row, "programId", "program_id") ?? "",
    companyDisplayName:
      pickString(row, "companyDisplayName", "company_display_name") ?? "",
    companyLogoPath: pickString(row, "companyLogoPath", "company_logo_path"),
    versionId,
    versionNumber: pickNumber(row, "versionNumber", "version_number") ?? 0,
    locale: pickString(row, "locale", "language") ?? "en",
    title: pickString(row, "title") ?? "",
    bodyHtmlSanitized: sanitizeSellerCommissionTermsHtml(
      pickString(row, "bodyHtmlSanitized", "body_html_sanitized", "bodyHtml") ??
        "",
    ),
    contentHash: pickString(row, "contentHash", "content_hash") ?? "",
    publishedAt: pickString(row, "publishedAt", "published_at") ?? "",
    effectiveAt: pickString(row, "effectiveAt", "effective_at") ?? "",
  };
}


export type SellerCommissionTermsReadiness = {
  hasPublishedTerms: boolean;
  publishedVersion: number | null;
  publishedLanguage: string | null;
  publishedTitle: string | null;
  effectiveAt: string | null;
  blocksRecruitment: boolean;
  reason: "ok" | "missing_published_terms" | "core_unavailable";
};

function normalizeTermsLocale(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  return trimmed.split("-")[0] || null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildSellerCommissionTermsStarterHtml(labels: {
  sellerRelationship: string;
  commissionAndQualification: string;
  settlementAndPayouts: string;
  refundsAndCancellations: string;
  marketingRules: string;
  termination: string;
  otherConditions: string;
  placeholderHint: string;
}): string {
  const section = (heading: string) =>
    `<h2>${escapeHtml(heading)}</h2><p>${escapeHtml(labels.placeholderHint)}</p>`;
  return [
    section(labels.sellerRelationship),
    section(labels.commissionAndQualification),
    section(labels.settlementAndPayouts),
    section(labels.refundsAndCancellations),
    section(labels.marketingRules),
    section(labels.termination),
    section(labels.otherConditions),
  ].join("");
}

export function normalizeSellerCommissionTermsDraft(input: {
  title?: unknown;
  bodyHtml?: unknown;
  language?: unknown;
}):
  | { ok: true; title: string; bodyHtml: string; language: string }
  | { ok: false; issues: string[] } {
  const issues: string[] = [];
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const language = normalizeTermsLocale(
    typeof input.language === "string" ? input.language : "en",
  );
  const bodyHtml = sanitizeSellerCommissionTermsHtml(
    typeof input.bodyHtml === "string" ? input.bodyHtml : "",
  );

  if (!title || title.length > 200) issues.push("title_required");
  if (!language) issues.push("locale_required");
  if (sellerCommissionTermsBodyIsEmpty(bodyHtml)) issues.push("body_required");
  if (bodyHtml.length > 200_000) issues.push("body_too_large");

  if (issues.length || !language) return { ok: false, issues };
  return { ok: true, title, bodyHtml, language };
}

export function evaluateSellerCommissionTermsReadiness(
  published: SellerCommissionTermsDocument | null | undefined,
  options?: { coreAvailable?: boolean },
): SellerCommissionTermsReadiness {
  if (options?.coreAvailable === false) {
    return {
      hasPublishedTerms: false,
      publishedVersion: null,
      publishedLanguage: null,
      publishedTitle: null,
      effectiveAt: null,
      blocksRecruitment: true,
      reason: "core_unavailable",
    };
  }
  if (!published || published.status !== "published" || published.version == null) {
    return {
      hasPublishedTerms: false,
      publishedVersion: null,
      publishedLanguage: null,
      publishedTitle: null,
      effectiveAt: null,
      blocksRecruitment: true,
      reason: "missing_published_terms",
    };
  }
  return {
    hasPublishedTerms: true,
    publishedVersion: published.version,
    publishedLanguage: published.language,
    publishedTitle: published.title,
    effectiveAt: published.effectiveAt,
    blocksRecruitment: false,
    reason: "ok",
  };
}
