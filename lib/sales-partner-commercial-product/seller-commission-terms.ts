/**
 * Company seller & commission terms — Agent 1 Core contract.
 *
 * Written terms are company-owned legal documents (draft / published versions).
 * They are NOT a commission calculation engine: rates, triggers, recurring
 * duration, and payouts remain product-level Core settings and settlement config.
 *
 * Persistence: Core RPCs (SQL candidate). Fail-closed until writer gate YES.
 */

import { createHash } from "node:crypto";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { resolveMerchantStagingGate } from "./staging-activation-gates";
import {
  sanitizeSellerCommissionTermsHtml,
  sellerCommissionTermsBodyIsEmpty,
} from "./seller-commission-terms-sanitize";

export const SELLER_COMMISSION_TERMS_CONTRACT_ID =
  "sales_partner_seller_commission_terms_v1" as const;

export const SELLER_COMMISSION_TERMS_DOCUMENT_KEY =
  "seller_commission_terms" as const;

export const SELLER_COMMISSION_TERMS_CORE_RPCS = {
  getWorkspace: "get_sales_partner_seller_commission_terms",
  saveDraft: "save_sales_partner_seller_commission_terms_draft",
  publish: "publish_sales_partner_seller_commission_terms",
  getPublishedPublic: "get_public_sales_partner_seller_commission_terms",
  getSellerAccess: "get_seller_sales_partner_commission_terms",
  reaccept: "reaccept_seller_sales_partner_commission_terms",
  sqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_v1.sql",
  recruitmentGateSqlCandidate:
    "docs/platform/sql-candidates/sales_partner_seller_commission_terms_recruitment_gate_v1.sql",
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

export type SellerCommissionTermsPublicationStatus =
  | "missing"
  | "draft"
  | "published"
  | "archived";

export type SellerCommissionTermsDraftInput = {
  title: string;
  /** Locale for this draft body (Global Language Center codes). */
  locale: string;
  /**
   * Raw rich-text HTML from the editor.
   * APP may pre-sanitize for UX, but Core re-sanitizes and computes the
   * authoritative content hash — never trust client hash/sanitized HTML alone.
   */
  bodyHtml: string;
  idempotencyKey: string;
  /** Optional: draft a translation of an already-published version number. */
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
  history: Array<Pick<SellerCommissionTermsVersionSnapshot, "versionId" | "versionNumber" | "locale" | "publishedAt" | "title">>;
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
  | { ok: true; value: { title: string; locale: string; bodyHtmlSanitized: string; contentHash: string; idempotencyKey: string } }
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
  | { ok: true; evidence: Omit<SellerCommissionTermsAcceptanceEvidence, "applicationId" | "acceptedAtUtc"> & { acceptedAtUtc?: string } }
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

/** Optional editable starter sections — never auto-published. */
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

export function hashSellerCommissionTermsBody(sanitizedHtml: string): string {
  return createHash("sha256").update(sanitizedHtml, "utf8").digest("hex");
}

export function normalizeTermsLocale(raw: string | null | undefined): string | null {
  return matchCustomerActiveLocale(raw);
}

/** Map a requested or session language onto an active customer locale. */
export function resolveSellerCommissionTermsLocale(
  requested: string | null | undefined,
  sessionLocale: string,
): string | null {
  const raw = typeof requested === "string" ? requested.trim() : "";
  if (raw) return normalizeTermsLocale(raw);
  return normalizeTermsLocale(sessionLocale);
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

/**
 * Recruitment / publish readiness — company must have a published terms version.
 * Does not suspend existing sellers; blocks new recruitment enablement only.
 */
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
  const required = normalizeTermsLocale(input.requiredLocale ?? null);
  if (required && input.published.locale !== required) {
    // Source published version may still satisfy gate; locale-specific
    // translation availability is Agent 2 / GLC. Gate uses any published version.
  }
  return { ok: true, published: input.published };
}

/**
 * Server-side application acceptance check — checkbox must be explicit,
 * version must match the currently published terms for the company program.
 */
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
  if (!/^[a-f0-9]{64}$/.test(hash) || hash !== input.published.contentHash) {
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

/**
 * Financial separation guard — terms HTML must never be treated as rate source.
 */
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

/** Canonical settings surface for company terms administration (single editor). */
export const SELLER_COMMISSION_TERMS_SETTINGS_HREF =
  "/app/sales-partner/settings?tab=commission" as const;

/** Legacy sales?tab=rules deep link → same terms administration. */
export const SELLER_COMMISSION_TERMS_LEGACY_RULES_HREF =
  "/app/sales-partner/sales?tab=rules" as const;

// ---------------------------------------------------------------------------
// Agent 7 UI document shape — maps Core snake_case snapshots without a second
// agreement engine. Financial rates remain product/settlement Core.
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

export const SELLER_COMMISSION_TERMS_STARTER_SECTIONS =
  SELLER_COMMISSION_TERMS_STARTER_SECTION_KEYS;

export type SellerCommissionTermsStarterSection =
  SellerCommissionTermsStarterSectionKey;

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

/** Parse Core snake_case or UI camelCase into the Agent 7 document shape. */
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

/**
 * Client/UI consent check for recruitment. Language alone is not a
 * reacceptance trigger — version number must match the published document.
 */
export function validateTermsAcceptancePayload(input: {
  termsVersion?: unknown;
  language?: unknown;
  accepted?: unknown;
  expectedPublishedVersion?: number | null;
  versionId?: unknown;
  contentHash?: unknown;
}):
  | {
      ok: true;
      termsVersion: number;
      language: string;
      versionId: string | null;
      contentHash: string | null;
    }
  | { ok: false; reason: string } {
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
  const language = normalizeTermsLocale(
    typeof input.language === "string" ? input.language : null,
  );
  if (!language) return { ok: false, reason: "invalid_language" };
  const versionId =
    typeof input.versionId === "string" && input.versionId.trim()
      ? input.versionId.trim()
      : null;
  const contentHash =
    typeof input.contentHash === "string" && /^[a-f0-9]{64}$/i.test(input.contentHash.trim())
      ? input.contentHash.trim().toLowerCase()
      : null;
  return { ok: true, termsVersion, language, versionId, contentHash };
}

/**
 * Language/locale change alone never requires reacceptance.
 * Only a new published version_number does.
 */
export function sellerRequiresTermsReacceptance(input: {
  acceptedVersionNumber: number | null | undefined;
  currentPublishedVersionNumber: number | null | undefined;
}): boolean {
  if (
    input.currentPublishedVersionNumber == null ||
    !Number.isInteger(input.currentPublishedVersionNumber)
  ) {
    return false;
  }
  if (
    input.acceptedVersionNumber == null ||
    !Number.isInteger(input.acceptedVersionNumber)
  ) {
    return true;
  }
  return input.acceptedVersionNumber !== input.currentPublishedVersionNumber;
}

/** Map Core workspace/version JSON into UI documents for admin panels. */
export function mapCoreVersionToUiDocument(
  raw: unknown,
  extras?: Partial<SellerCommissionTermsDocument>,
): SellerCommissionTermsDocument | null {
  const parsed = parseSellerCommissionTermsDocument(raw);
  if (!parsed) return null;
  return { ...parsed, ...extras };
}
