/**
 * Company seller & commission terms — document contract (Agent 7 UI).
 * Persistence / versioning / recruitment gates: Agent 1 Core RPCs.
 * Feature owner: CUSTOMER APP · No second agreement engine.
 *
 * Financial separation: this document is not a commission calculation engine.
 * Product/variant rates remain in Core product commission settings.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";
import { sanitizeSellerCommissionTermsHtml } from "./seller-commission-terms-sanitize";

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
  effectiveAt: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  companyDisplayName: string | null;
  companyLogoUrl: string | null;
};

export type SellerCommissionTermsAcceptanceEvidence = {
  applicationId: string | null;
  sellerIdentity: string | null;
  organizationId: string;
  sellerProgramId: string;
  termsVersion: number;
  language: string;
  acceptedAt: string;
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

export const SELLER_COMMISSION_TERMS_STARTER_SECTIONS = [
  "seller_relationship",
  "commission_and_qualification",
  "settlement_and_payouts",
  "refunds_and_cancellations",
  "marketing_rules",
  "termination",
  "other_conditions",
] as const;

export type SellerCommissionTermsStarterSection =
  (typeof SELLER_COMMISSION_TERMS_STARTER_SECTIONS)[number];

/** Compile-time fail-closed until Agent 1 activates Core writers. */
const SELLER_COMMISSION_TERMS_WRITES_COMPILE = false;

export const SELLER_COMMISSION_TERMS_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "SELLER_COMMISSION_TERMS_WRITES_ACTIVATED",
  SELLER_COMMISSION_TERMS_WRITES_COMPILE,
);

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
    effectiveAt: null,
    publishedAt: null,
    updatedAt: null,
    companyDisplayName: null,
    companyLogoUrl: null,
  };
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function normalizeSellerCommissionTermsDraft(input: {
  title?: unknown;
  bodyHtml?: unknown;
  language?: unknown;
}): { ok: true; title: string; bodyHtml: string; language: string } | { ok: false; issues: string[] } {
  const issues: string[] = [];
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const language =
    typeof input.language === "string" && input.language.trim().length >= 2
      ? input.language.trim().toLowerCase()
      : "en";
  const bodyHtml = sanitizeSellerCommissionTermsHtml(
    typeof input.bodyHtml === "string" ? input.bodyHtml : "",
  );

  if (!title || title.length > 200) issues.push("title_required");
  if (!bodyHtml.trim()) issues.push("body_required");
  if (bodyHtml.length > 200_000) issues.push("body_too_large");

  if (issues.length) return { ok: false, issues };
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

export function parseSellerCommissionTermsDocument(
  raw: unknown,
): SellerCommissionTermsDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const status =
    row.status === "published" || row.status === "superseded" || row.status === "draft"
      ? row.status
      : "draft";
  const language =
    typeof row.language === "string" && row.language.trim()
      ? row.language.trim().toLowerCase()
      : "en";
  return {
    documentId: typeof row.documentId === "string" ? row.documentId : null,
    organizationId: typeof row.organizationId === "string" ? row.organizationId : null,
    sellerProgramId: typeof row.sellerProgramId === "string" ? row.sellerProgramId : null,
    language,
    title: typeof row.title === "string" ? row.title : "",
    bodyHtml: sanitizeSellerCommissionTermsHtml(
      typeof row.bodyHtml === "string" ? row.bodyHtml : "",
    ),
    status,
    version: typeof row.version === "number" && Number.isFinite(row.version) ? row.version : null,
    effectiveAt: typeof row.effectiveAt === "string" ? row.effectiveAt : null,
    publishedAt: typeof row.publishedAt === "string" ? row.publishedAt : null,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : null,
    companyDisplayName:
      typeof row.companyDisplayName === "string" ? row.companyDisplayName : null,
    companyLogoUrl: typeof row.companyLogoUrl === "string" ? row.companyLogoUrl : null,
  };
}

/** Public projection — never includes drafts or private fields. */
export function toPublicSellerCommissionTerms(
  doc: SellerCommissionTermsDocument | null,
): SellerCommissionTermsDocument | null {
  if (!doc || doc.status !== "published" || doc.version == null) return null;
  return {
    ...doc,
    status: "published",
    bodyHtml: sanitizeSellerCommissionTermsHtml(doc.bodyHtml),
  };
}

export function validateTermsAcceptancePayload(input: {
  termsVersion?: unknown;
  language?: unknown;
  accepted?: unknown;
  expectedPublishedVersion?: number | null;
}): { ok: true; termsVersion: number; language: string } | { ok: false; reason: string } {
  if (input.accepted !== true) {
    return { ok: false, reason: "consent_required" };
  }
  const termsVersion =
    typeof input.termsVersion === "number" && Number.isInteger(input.termsVersion)
      ? input.termsVersion
      : null;
  if (termsVersion == null || termsVersion < 1) {
    return { ok: false, reason: "invalid_terms_version" };
  }
  if (
    input.expectedPublishedVersion != null &&
    termsVersion !== input.expectedPublishedVersion
  ) {
    return { ok: false, reason: "stale_terms_version" };
  }
  const language =
    typeof input.language === "string" && input.language.trim().length >= 2
      ? input.language.trim().toLowerCase()
      : null;
  if (!language) return { ok: false, reason: "invalid_language" };
  return { ok: true, termsVersion, language };
}
