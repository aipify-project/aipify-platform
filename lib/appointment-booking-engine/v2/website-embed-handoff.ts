/**
 * Agent 5 ↔ Agent 4 — booking embed / Page Studio interoperability.
 * Links and path contracts only — no parallel page store, no LIVE embed activation.
 * Consumes A4 WEBSITE_PAGE_STUDIO_SCHEMA_VERSION booking page kind + embedRefs.
 */

import {
  WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
  type WebsitePageDocument,
  type WebsitePageKind,
} from "@/lib/website-page-studio/types";
import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_ENGINE_CONTRACT_ID,
  BOOKING_ENGINE_CONTRACT_VERSION,
} from "./types";

export const BOOKING_WEBSITE_EMBED_HANDOFF_ID =
  "agent5.booking.website_embed.interface.v1" as const;
export const BOOKING_WEBSITE_EMBED_HANDOFF_VERSION = "1.0.0" as const;

/** Canonical APP booking surface — A4 pages may deep-link here only. */
export const BOOKING_APP_CANONICAL_PATH = "/app/appointments" as const;

export type BookingWebsiteEmbedHandoff = {
  handoffId: typeof BOOKING_WEBSITE_EMBED_HANDOFF_ID;
  version: typeof BOOKING_WEBSITE_EMBED_HANDOFF_VERSION;
  producer: "A5";
  consumer: "A4";
  bookingContractId: typeof BOOKING_ENGINE_CONTRACT_ID;
  bookingContractVersion: typeof BOOKING_ENGINE_CONTRACT_VERSION;
  pageStudioSchemaVersion: typeof WEBSITE_PAGE_STUDIO_SCHEMA_VERSION;
  tenantBinding: "organizationId/tenantId must match on both sides";
  embed: {
    /** Public or APP-relative booking path for Page Studio embedRefs.bookingPath */
    bookingPath: string;
    pageKindRequired: Extract<WebsitePageKind, "booking">;
    /** Never copy prices into website HTML — A1 owns money. */
    pricesEmbedded: false;
    /** LIVE widget/runtime embed stays off until owner YES + auth. */
    liveEmbedArmed: false;
  };
  failureSemantics: "fail_closed_on_tenant_mismatch_or_forbidden_path";
  dependencies: readonly [
    "website.cms",
    "page.studio.sales_partner",
    "booking.calendar",
  ];
};

export function buildBookingWebsiteEmbedHandoff(input: {
  organizationId: string;
  /** Optional public booking path; must be relative and not an external URL. */
  bookingPath?: string;
}):
  | { ok: true; handoff: BookingWebsiteEmbedHandoff }
  | { ok: false; reason: "missing_organization" | "forbidden_booking_path" } {
  if (!input.organizationId.trim()) {
    return { ok: false, reason: "missing_organization" };
  }
  const path = (input.bookingPath ?? BOOKING_APP_CANONICAL_PATH).trim();
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[<>"']/.test(path) ||
    /^https?:/i.test(path)
  ) {
    return { ok: false, reason: "forbidden_booking_path" };
  }

  return {
    ok: true,
    handoff: {
      handoffId: BOOKING_WEBSITE_EMBED_HANDOFF_ID,
      version: BOOKING_WEBSITE_EMBED_HANDOFF_VERSION,
      producer: "A5",
      consumer: "A4",
      bookingContractId: BOOKING_ENGINE_CONTRACT_ID,
      bookingContractVersion: BOOKING_ENGINE_CONTRACT_VERSION,
      pageStudioSchemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      tenantBinding: "organizationId/tenantId must match on both sides",
      embed: {
        bookingPath: path,
        pageKindRequired: "booking",
        pricesEmbedded: false,
        liveEmbedArmed: false,
      },
      failureSemantics: "fail_closed_on_tenant_mismatch_or_forbidden_path",
      dependencies: ["website.cms", "page.studio.sales_partner", "booking.calendar"],
    },
  };
}

/**
 * Validate an A4 Page Studio booking document against A5 embed rules.
 * Does not publish or activate embeds.
 */
export function validateBookingPageStudioInterop(input: {
  document: Pick<
    WebsitePageDocument,
    "organizationId" | "pageKind" | "schemaVersion" | "aipifyFooterRequired"
  >;
  expectedOrganizationId: string;
  bookingPath?: string | null;
}):
  | { ok: true; liveEmbedArmed: false; activationEnabled: false }
  | {
      ok: false;
      reason:
        | "tenant_mismatch"
        | "page_kind_not_booking"
        | "schema_mismatch"
        | "footer_required"
        | "forbidden_booking_path"
        | "activation_blocked";
    } {
  if (input.document.organizationId !== input.expectedOrganizationId) {
    return { ok: false, reason: "tenant_mismatch" };
  }
  if (input.document.pageKind !== "booking") {
    return { ok: false, reason: "page_kind_not_booking" };
  }
  if (input.document.schemaVersion !== WEBSITE_PAGE_STUDIO_SCHEMA_VERSION) {
    return { ok: false, reason: "schema_mismatch" };
  }
  if (input.document.aipifyFooterRequired !== true) {
    return { ok: false, reason: "footer_required" };
  }
  if (input.bookingPath) {
    const built = buildBookingWebsiteEmbedHandoff({
      organizationId: input.expectedOrganizationId,
      bookingPath: input.bookingPath,
    });
    if (!built.ok) return { ok: false, reason: "forbidden_booking_path" };
  }
  if (BOOKING_ACTIVATION_ENABLED) {
    // Defense — V2 package constant is false; reject unexpected activation.
    return { ok: false, reason: "activation_blocked" };
  }
  return {
    ok: true,
    liveEmbedArmed: false,
    activationEnabled: false,
  };
}
