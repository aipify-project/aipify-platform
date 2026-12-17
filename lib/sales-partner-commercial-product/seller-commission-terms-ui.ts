/**
 * Client-safe seller commission terms helpers.
 * No node:crypto / server-only leaves — safe for Turbopack client panels.
 */

import { sanitizeSellerCommissionTermsHtml } from "./seller-commission-terms-sanitize";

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
