/**
 * Client-safe seller commission terms helpers for APP panels.
 * Never import the Core module that pulls node:crypto into the browser graph.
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

function pickString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function pickNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

export function parseSellerCommissionTermsDocument(
  raw: unknown,
): SellerCommissionTermsDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const statusRaw = pickString(row.status) ?? "draft";
  const status: SellerCommissionTermsStatus =
    statusRaw === "published" || statusRaw === "superseded" || statusRaw === "draft"
      ? statusRaw
      : "draft";
  const language =
    normalizeTermsLocale(
      pickString(row.locale, row.language, row.accepted_locale) ?? "en",
    ) ?? "en";
  const bodyHtml = sanitizeSellerCommissionTermsHtml(
    pickString(row.body_html_sanitized, row.bodyHtml, row.body_html) ?? "",
  );
  return {
    documentId: pickString(row.document_id, row.documentId),
    organizationId: pickString(row.organization_id, row.organizationId),
    sellerProgramId: pickString(row.program_id, row.sellerProgramId, row.seller_program_id),
    language,
    title: pickString(row.title) ?? "",
    bodyHtml,
    status,
    version: pickNumber(row.version_number, row.version, row.termsVersion),
    versionId: pickString(row.version_id, row.versionId),
    contentHash: pickString(row.content_hash, row.contentHash),
    effectiveAt: pickString(row.effective_at, row.effectiveAt),
    publishedAt: pickString(row.published_at, row.publishedAt, row.accepted_at),
    updatedAt: pickString(row.updated_at, row.updatedAt),
    companyDisplayName: pickString(
      row.company_display_name,
      row.companyDisplayName,
    ),
    companyLogoUrl: pickString(
      row.company_logo_path,
      row.company_logo_url,
      row.companyLogoUrl,
      row.companyLogoPath,
    ),
  };
}
