/**
 * Email Studio V1 — APP-owned studio contracts over existing Sales Partner email Core.
 * Feature owner: CUSTOMER APP (UI) + Core (persistence/transport).
 * Transport stays fail-closed until separate owner YES.
 */

import type { EmailStudioDesignTokens } from "./design";

export const EMAIL_STUDIO_MODULE_ID = "email_studio_v1" as const;

/**
 * Persistence + publish activated after Staging table YES (2026-12-05).
 * Runtime still returns core_unavailable when the table is absent (e.g. Production until YES).
 * Test send / transport remain fail-closed.
 */
export const EMAIL_STUDIO_PERSISTENCE_ACTIVATED = true;
export const EMAIL_STUDIO_PUBLISH_ACTIVATED = true;
export const EMAIL_STUDIO_TEST_SEND_ACTIVATED = false;

export type EmailStudioSectionType =
  | "logo"
  | "heading"
  | "text"
  | "image"
  | "button"
  | "product_card"
  | "commission"
  | "stats"
  | "social"
  | "divider"
  | "contact"
  | "signature"
  | "aipify_footer";

export type EmailStudioSection = {
  id: string;
  type: EmailStudioSectionType;
  /** Locked sections cannot be removed, hidden, or reordered past footer rules. */
  locked: boolean;
  visible: boolean;
  content: Record<string, string>;
};

export type EmailStudioDraft = {
  templateKey: string;
  locale: string;
  versionStatus: "original" | "draft" | "active";
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  signature: string;
  senderDisplayName: string;
  sections: EmailStudioSection[];
  /** Scoped design tokens — never apply to locked Aipify footer. */
  design: EmailStudioDesignTokens;
  /** Optimistic concurrency token — null until Core persistence. */
  revision: string | null;
};

export type EmailStudioVariableKey =
  | "first_name"
  | "company_name"
  | "product_name"
  | "commission_amount"
  | "sale_amount"
  | "sale_reference"
  | "personal_sales_link"
  | "seller_panel"
  | "support_link"
  | "settlement_reference";

export const EMAIL_STUDIO_VARIABLES: readonly {
  key: EmailStudioVariableKey;
  /** Existing Sales Partner template placeholder when mapped. */
  templatePlaceholder: string;
  previewSample: string;
}[] = [
  { key: "first_name", templatePlaceholder: "seller_name", previewSample: "Alex" },
  {
    key: "company_name",
    templatePlaceholder: "company_name",
    /** Illustrative only — runtime replaces with branding company name. */
    previewSample: "Your company",
  },
  { key: "product_name", templatePlaceholder: "product_name", previewSample: "Model Profile" },
  { key: "commission_amount", templatePlaceholder: "commission_amount", previewSample: "250" },
  { key: "sale_amount", templatePlaceholder: "sale_amount", previewSample: "1000" },
  { key: "sale_reference", templatePlaceholder: "sale_reference", previewSample: "ORD-1024" },
  {
    key: "personal_sales_link",
    templatePlaceholder: "personal_sales_link",
    previewSample: "https://example.com/s/preview",
  },
  { key: "seller_panel", templatePlaceholder: "seller_panel", previewSample: "/app/sales-partner" },
  { key: "support_link", templatePlaceholder: "support_link", previewSample: "/app/support" },
  {
    key: "settlement_reference",
    templatePlaceholder: "settlement_reference",
    previewSample: "PAY-1024",
  },
] as const;

export type EmailStudioPreviewMode = "desktop" | "mobile" | "plain";

export type { EmailStudioDesignTokens } from "./design";
