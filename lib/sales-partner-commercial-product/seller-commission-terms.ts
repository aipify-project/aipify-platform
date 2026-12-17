/**
 * Company seller & commission terms — unified Agent 1 Core + Agent 7 UI contract.
 * One Core. No parallel agreement engine.
 *
 * Financial separation: this document is not a commission calculation engine.
 * Product/variant rates remain in Core product commission settings.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";
import {
  sanitizeSellerCommissionTermsHtml,
  sellerCommissionTermsBodyIsEmpty,
} from "./seller-commission-terms-sanitize";

export const SELLER_COMMISSION_TERMS_CONTRACT_ID =
  "sales_partner_seller_commission_terms_v1" as const;

export const SELLER_COMMISSION_TERMS_DOCUMENT_KEY =
  "seller_commission_terms" as const;

/** Authoritative Core RPC names (Agent 1). */
export const SELLER_COMMISSION_TERMS_CORE_RPCS = {
  getWorkspace: "get_sales_partner_seller_commission_terms",
  saveDraft: "save_sales_partner_seller_commission_terms_draft",
  publish: "publish_sales_partner_seller_commission_terms",
  getPublishedPublic: "get_public_sales_partner_seller_commission_terms",
  getSellerAccess: "get_seller_sales_partner_commission_terms",
  reaccept: "reaccept_seller_sales_partner_commission_terms",
  /** Agent 7 UI aliases — SQL wrappers over the same Core. */
  getBundle: "get_sales_partner_seller_commission_terms_bundle",
  upsertDraft: "upsert_sales_partner_seller_commission_terms_draft",
  sqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_v1.sql",
  recruitmentGateSqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_recruitment_gate_v1.sql",
  approvalMembershipSqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_approval_membership_v1.sql",
  rollbackSqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_v1_rollback.sql",
  stagingVerifySqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_staging_verify_v1.sql",
} as const;

const WRITES_COMPILE = false;
export const SELLER_COMMISSION_TERMS_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "SELLER_COMMISSION_TERMS_WRITES_ACTIVATED",
  WRITES_COMPILE,
);

// ---------------------------------------------------------------------------
// Agent 1 Core types
// ---------------------------------------------------------------------------

export type SellerCommissionTermsPublicationStatus =
  | "missing"
  | "draft"
  | "published"
  | "archived";

export type SellerCommissionTermsDraftInput = {
  title: string;
  locale: string;
  bodyHtml: string;
  idempotencyKey: string;
  targetVersionNumber?: number | null;
};

export type SellerCommissionTermsVersionSnapshot = {
  versionId: string;
  versionNumber: number;
  locale: string;
  title: string;
  bodyHtmlSanitized: string;
  contentHash: string;
  status: "draft" | "published";
  publishedAt: string | null;
  effectiveAt: string | null;
};

export type SellerCommissionTermsWorkspace = {
  organizationId: string;
  programId: string;
  documentId: string | null;
  publicationStatus: SellerCommissionTermsPublicationStatus;
  draft: SellerCommissionTermsVersionSnapshot | null;
  published: SellerCommissionTermsVersionSnapshot | null;
  history: Array<
    Pick<
      SellerCommissionTermsVersionSnapshot,
      "versionId" | "versionNumber" | "locale" | "publishedAt" | "title"
    >
  >;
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

export type SellerCommissionTermsAcceptanceEvidence = {
  organizationId: string;
  programId: string;
  applicationId: string | null;
  applicantIdentity: string;
  versionId: string;
  versionNumber: number;
  contentHash: string;
  acceptedLocale: string;
  acceptedAtUtc: string;
  acceptanceAction: "accept" | "reaccept";
};

export type SellerCommissionTermsDraftValidation =
  | {
      ok: true;
      value: {
        title: string;
        locale: string;
        bodyHtmlSanitized: string;
        contentHash: string;
        idempotencyKey: string;
      };
    }
  | { ok: false; issues: string[] };

export type RecruitmentTermsGateResult =
  | { ok: true; published: SellerCommissionTermsVersionSnapshot }
  | {
      ok: false;
      reason:
        | "terms_missing"
        | "terms_draft_only"
        | "terms_unpublished"
        | "terms_locale_unavailable";
    };

export type ApplicationTermsAcceptanceValidation =
  | {
      ok: true;
      evidence: Omit<
        SellerCommissionTermsAcceptanceEvidence,
        "applicationId" | "acceptedAtUtc"
      > & { acceptedAtUtc?: string };
    }
  | {
      ok: false;
      reason:
        | "consent_required"
        | "terms_missing"
        | "stale_or_invalid_version"
        | "locale_mismatch"
        | "hash_mismatch"
        | "cross_company_forbidden";
    };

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

/** Agent 7 alias */
export const SELLER_COMMISSION_TERMS_STARTER_SECTIONS =
  SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS;
export type SellerCommissionTermsStarterSection =
  SellerCommissionTermsStarterSectionKey;

export function hashSellerCommissionTermsBody(sanitizedHtml: string): string {
  // Runtime require keeps node:crypto off client Turbopack graphs that import
  // shared terms helpers (starter keys, parseDocument) from this module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createHash } = require("node:crypto") as typeof import("node:crypto");
  return createHash("sha256").update(sanitizedHtml, "utf8").digest("hex");
}

export function normalizeTermsLocale(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const locale = raw.trim().toLowerCase();
  if (!/^[a-z]{2}(?:-[a-z]{2})?$/.test(locale)) return null;
  return locale;
}

export function validateSellerCommissionTermsDraft(
  input: Partial<SellerCommissionTermsDraftInput>,
): SellerCommissionTermsDraftValidation {
  const issues: string[] = [];
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const locale = normalizeTermsLocale(input.locale);
  const idempotencyKey =
    typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  const bodyHtmlSanitized = sanitizeSellerCommissionTermsHtml(input.bodyHtml);

  if (!title) issues.push("title_required");
  if (title.length > 200) issues.push("title_too_long");
  if (!locale) issues.push("locale_required");
  if (!idempotencyKey || idempotencyKey.length > 120) {
    issues.push("idempotency_required");
  }
  if (sellerCommissionTermsBodyIsEmpty(bodyHtmlSanitized)) {
    issues.push("body_required");
  }
  if (bodyHtmlSanitized.length > 200_000) issues.push("body_too_long");

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    value: {
      title,
      locale: locale!,
      bodyHtmlSanitized,
      contentHash: hashSellerCommissionTermsBody(bodyHtmlSanitized),
      idempotencyKey,
    },
  };
}

export function evaluateRecruitmentTermsGate(input: {
  published: SellerCommissionTermsVersionSnapshot | null;
  requiredLocale?: string | null;
}): RecruitmentTermsGateResult {
  if (!input.published || input.published.status !== "published") {
    return {
      ok: false,
      reason: input.published?.status === "draft" ? "terms_draft_only" : "terms_missing",
    };
  }
  if (!input.published.publishedAt) {
    return { ok: false, reason: "terms_unpublished" };
  }
  return { ok: true, published: input.published };
}

export function validateApplicationTermsAcceptance(input: {
  consentAccepted: boolean;
  organizationId: string;
  programId: string;
  applicantIdentity: string;
  acceptedVersionId: string | null | undefined;
  acceptedVersionNumber: number | null | undefined;
  acceptedLocale: string | null | undefined;
  acceptedContentHash: string | null | undefined;
  published: SellerCommissionTermsPublicView | null;
  acceptanceAction?: "accept" | "reaccept";
}): ApplicationTermsAcceptanceValidation {
  if (input.consentAccepted !== true) {
    return { ok: false, reason: "consent_required" };
  }
  if (!input.published) {
    return { ok: false, reason: "terms_missing" };
  }
  if (
    input.published.organizationId !== input.organizationId ||
    input.published.programId !== input.programId
  ) {
    return { ok: false, reason: "cross_company_forbidden" };
  }

  const locale = normalizeTermsLocale(input.acceptedLocale);
  if (!locale || locale !== input.published.locale) {
    return { ok: false, reason: "locale_mismatch" };
  }

  const versionId =
    typeof input.acceptedVersionId === "string" ? input.acceptedVersionId.trim() : "";
  const versionNumber =
    typeof input.acceptedVersionNumber === "number" &&
    Number.isInteger(input.acceptedVersionNumber) &&
    input.acceptedVersionNumber >= 1
      ? input.acceptedVersionNumber
      : null;
  const hash =
    typeof input.acceptedContentHash === "string"
      ? input.acceptedContentHash.trim().toLowerCase()
      : "";

  if (
    !versionId ||
    versionId !== input.published.versionId ||
    versionNumber !== input.published.versionNumber
  ) {
    return { ok: false, reason: "stale_or_invalid_version" };
  }
  if (hash && (!/^[a-f0-9]{64}$/.test(hash) || hash !== input.published.contentHash)) {
    return { ok: false, reason: "hash_mismatch" };
  }

  const applicantIdentity = input.applicantIdentity.trim().toLowerCase();
  if (!applicantIdentity) {
    return { ok: false, reason: "consent_required" };
  }

  return {
    ok: true,
    evidence: {
      organizationId: input.organizationId,
      programId: input.programId,
      applicantIdentity,
      versionId: input.published.versionId,
      versionNumber: input.published.versionNumber,
      contentHash: input.published.contentHash,
      acceptedLocale: locale,
      acceptanceAction: input.acceptanceAction ?? "accept",
    },
  };
}

export function assertTermsAreNotCommissionEngine(): {
  ratesSource: "product_variant_billing_interval_core";
  triggersSource: "product_commission_register_core";
  payoutSource: "settlement_configuration_core";
  termsDocumentIsCalculationEngine: false;
} {
  return {
    ratesSource: "product_variant_billing_interval_core",
    triggersSource: "product_commission_register_core",
    payoutSource: "settlement_configuration_core",
    termsDocumentIsCalculationEngine: false,
  };
}

/** Reacceptance is version_number only — locale switch within same version is OK. */
export function sellerTermsReacceptanceRequired(input: {
  acceptedVersionNumber: number | null | undefined;
  currentPublishedVersionNumber: number | null | undefined;
}): boolean {
  if (
    typeof input.currentPublishedVersionNumber !== "number" ||
    !Number.isInteger(input.currentPublishedVersionNumber) ||
    input.currentPublishedVersionNumber < 1
  ) {
    return false;
  }
  if (
    typeof input.acceptedVersionNumber !== "number" ||
    !Number.isInteger(input.acceptedVersionNumber)
  ) {
    return true;
  }
  return input.acceptedVersionNumber !== input.currentPublishedVersionNumber;
}

export const SELLER_COMMISSION_TERMS_SETTINGS_HREF =
  "/app/sales-partner/settings?tab=commission" as const;

export const SELLER_COMMISSION_TERMS_LEGACY_RULES_HREF =
  "/app/sales-partner/sales?tab=rules" as const;

// ---------------------------------------------------------------------------
// Agent 7 UI document model (maps onto Agent 1 Core payloads)
// ---------------------------------------------------------------------------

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

function pickString(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function pickNumber(row: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

/** Parse Core (snake) or UI (camel) payloads into the Agent 7 document shape. */
export function parseSellerCommissionTermsDocument(
  raw: unknown,
): SellerCommissionTermsDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const statusRaw = pickString(row, "status") ?? "draft";
  const status: SellerCommissionTermsStatus =
    statusRaw === "published" || statusRaw === "superseded" || statusRaw === "draft"
      ? statusRaw
      : "draft";
  const language =
    pickString(row, "language", "locale")?.toLowerCase() ?? "en";
  const bodyRaw =
    pickString(row, "bodyHtml", "body_html_sanitized", "body_html") ?? "";
  return {
    documentId: pickString(row, "documentId", "document_id", "version_id"),
    organizationId: pickString(row, "organizationId", "organization_id"),
    sellerProgramId: pickString(row, "sellerProgramId", "program_id"),
    language,
    title: pickString(row, "title") ?? "",
    bodyHtml: sanitizeSellerCommissionTermsHtml(bodyRaw),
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
