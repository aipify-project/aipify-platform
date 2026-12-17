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
   * APP/API runs the trusted allowlist parser before Core write.
   * Core defense-in-depth re-sanitizes and computes the authoritative content hash.
   * Never trust browser-supplied sanitized HTML/hash as sole authority.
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

/**
 * Reacceptance is tied to published version_number only.
 * Locale/display switches within the same version must not force reaccept.
 */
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

/** Canonical settings surface for company terms administration (single editor). */
export const SELLER_COMMISSION_TERMS_SETTINGS_HREF =
  "/app/sales-partner/settings?tab=commission" as const;

/** Legacy sales?tab=rules deep link → same terms administration. */
export const SELLER_COMMISSION_TERMS_LEGACY_RULES_HREF =
  "/app/sales-partner/sales?tab=rules" as const;
