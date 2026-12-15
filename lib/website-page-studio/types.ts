/**
 * Website Page Studio V2 — shared page kinds and document model.
 * Feature owner: CUSTOMER APP (A4). Reuses Website CMS + existing Page Studio design.
 * Not a separate CMS product. Live publication remains YES-gated.
 */

import type { PageStudioDesignSettings } from "@/lib/sales-partner-commercial-product/page-studio-design";
import type { ActionLevel } from "@/lib/trust-action/levels";

export const WEBSITE_PAGE_STUDIO_SCHEMA_VERSION = "2.0.0" as const;

export const WEBSITE_PAGE_KINDS = [
  "website_home",
  "landing",
  "product",
  "booking",
  "recruitment",
] as const;

export type WebsitePageKind = (typeof WEBSITE_PAGE_KINDS)[number];

export const WEBSITE_PAGE_SECTION_IDS = [
  "hero",
  "about",
  "benefits",
  "products",
  "booking",
  "howItWorks",
  "faq",
  "imageText",
  "cta",
  "contact",
  "registration",
  "commissions",
  "channels",
  "footer",
] as const;

export type WebsitePageSectionId = (typeof WEBSITE_PAGE_SECTION_IDS)[number];

export type WebsitePageSectionState = {
  id: WebsitePageSectionId;
  visible: boolean;
};

export type WebsitePageSeo = {
  title: string;
  metaDescription: string;
  canonicalPath: string;
  noindex: boolean;
};

/** Media reference only — reuses existing asset storage; never embeds binaries. */
export type WebsitePageMediaRef = {
  assetId: string;
  altText: string;
  /** Relative or approved CDN path already stored for the tenant. */
  srcPath: string;
};

export type WebsitePageLocaleVariant = {
  locale: string;
  headline: string;
  intro: string;
  bodyText: string;
  ctaLabel: string;
  seo: WebsitePageSeo;
};

export type WebsitePageDocument = {
  schemaVersion: typeof WEBSITE_PAGE_STUDIO_SCHEMA_VERSION;
  pageId: string;
  organizationId: string;
  kind: WebsitePageKind;
  path: string;
  defaultLocale: string;
  locales: readonly WebsitePageLocaleVariant[];
  sections: readonly WebsitePageSectionState[];
  design: PageStudioDesignSettings;
  media: readonly WebsitePageMediaRef[];
  /** ProductOfAipify / legal footer always present. */
  aipifyFooterRequired: true;
  /** Optimistic concurrency token. */
  revision: number;
  updatedAtIso: string;
};

export type WebsitePageLifecycleStatus =
  | "draft"
  | "preview_ready"
  | "awaiting_approval"
  | "approved"
  | "publish_pending_proof"
  | "active"
  | "rolled_back"
  | "failed"
  | "disarmed";

export type WebsitePageLifecycleRecord = {
  pageId: string;
  organizationId: string;
  status: WebsitePageLifecycleStatus;
  revision: number;
  previewId: string | null;
  previewVerifiedAt: string | null;
  approvalActorId: string | null;
  approvalAt: string | null;
  publishOperationId: string | null;
  proof:
    | {
        dbChecksumMatch: boolean;
        acknowledgementOk: boolean;
        httpProofOk: boolean;
      }
    | null;
  activeVersionId: string | null;
  previousVersionId: string | null;
  livePublicationArmed: false;
  idempotencyKey: string | null;
  failureCode: string | null;
};

export type WebsitePageKompisAssistAction =
  | "draft_section"
  | "edit_copy"
  | "suggest_seo"
  | "prepare_preview"
  | "request_publish_approval";

export type WebsitePageKompisAssistRequest = {
  schemaVersion: typeof WEBSITE_PAGE_STUDIO_SCHEMA_VERSION;
  action: WebsitePageKompisAssistAction;
  organizationId: string;
  pageId: string;
  locale: string;
  actorId: string;
  /** Warm customer-facing prompt context — never executed as HTML. */
  customerIntent: string;
  riskLevel: ActionLevel;
  entitlementGranted: boolean;
  /** Embed boundaries for A5 booking / A1 product — links only, no copied prices. */
  embedRefs?: {
    bookingPath?: string | null;
    productPath?: string | null;
    checkoutPath?: string | null;
  };
};

export type WebsitePageKompisAssistResult =
  | {
      ok: true;
      action: WebsitePageKompisAssistAction;
      status: "prepared" | "needs_approval" | "preview_ready";
      /** Localized warm guidance key path — UI resolves via i18n. */
      messageKey: string;
      draftPatch: Partial<WebsitePageLocaleVariant> | null;
    }
  | {
      ok: false;
      reason:
        | "entitlement_denied"
        | "level_4_prohibited"
        | "forbidden_markup"
        | "unsupported_action"
        | "fail_closed";
    };

export type WebsitePageStudioHandoff = {
  producer: "A4";
  consumers: readonly ["A2", "A1", "A3", "A5"];
  schemaVersion: typeof WEBSITE_PAGE_STUDIO_SCHEMA_VERSION;
  tenantBinding: "organizationId on document + lifecycle; never from external payload";
  idempotency: "lifecycle.idempotencyKey required for publish/rollback fixtures";
  riskApproval: "maxAutonomousRiskLevel 0–1; publish requires explicit human confirmation";
  failureSemantics: "fail_closed; livePublicationArmed always false in V2 package";
  evidencePaths: readonly string[];
  dependencies: readonly [
    "website.cms",
    "page.studio.sales_partner",
    "trust.action",
    "companion.runtime",
  ];
};
