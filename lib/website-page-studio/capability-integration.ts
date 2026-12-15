/**
 * Licensed Booking / Rental / Commerce / Connect links for Page Studio.
 * Link-only embeds — never copy prices; never replace Kompis Web.
 */

import {
  BOOKING_APP_CANONICAL_PATH,
  buildBookingWebsiteEmbedHandoff,
  validateBookingPageStudioInterop,
} from "@/lib/appointment-booking-engine/v2/website-embed-handoff";
import type { WebsitePageDocument } from "./types";
import {
  isPageStudioCapabilityActive,
  type PageStudioEntitlementSnapshot,
} from "./entitlements";
import { sanitizeWebsitePageDocument } from "./schema";

export type PageStudioCapabilityLinks = {
  bookingPath: string | null;
  rentalPath: string | null;
  productPath: string | null;
  checkoutPath: string | null;
  connectPath: string | null;
  bookingLiveEmbedArmed: false;
};

export function resolvePageStudioCapabilityLinks(input: {
  organizationId: string;
  entitlements: PageStudioEntitlementSnapshot;
  overrides?: Partial<PageStudioCapabilityLinks>;
}): PageStudioCapabilityLinks {
  const bookingOk = isPageStudioCapabilityActive(input.entitlements, "booking_embed");
  const rentalOk = isPageStudioCapabilityActive(input.entitlements, "rental_booking");
  const productsOk = isPageStudioCapabilityActive(input.entitlements, "commerce_products");
  const checkoutOk = isPageStudioCapabilityActive(input.entitlements, "commerce_checkout");
  const connectOk = isPageStudioCapabilityActive(input.entitlements, "connect_integrations");

  const bookingHandoff = bookingOk
    ? buildBookingWebsiteEmbedHandoff({
        organizationId: input.organizationId,
        bookingPath: input.overrides?.bookingPath ?? BOOKING_APP_CANONICAL_PATH,
      })
    : null;

  return {
    bookingPath:
      bookingHandoff?.ok === true ? bookingHandoff.handoff.embed.bookingPath : null,
    rentalPath: rentalOk
      ? input.overrides?.rentalPath?.startsWith("/")
        ? input.overrides.rentalPath
        : "/app/appointments?mode=rental"
      : null,
    productPath: productsOk
      ? input.overrides?.productPath?.startsWith("/")
        ? input.overrides.productPath
        : "/products"
      : null,
    checkoutPath: checkoutOk
      ? input.overrides?.checkoutPath?.startsWith("/")
        ? input.overrides.checkoutPath
        : "/checkout"
      : null,
    connectPath: connectOk
      ? input.overrides?.connectPath?.startsWith("/")
        ? input.overrides.connectPath
        : "/app/integration-engine"
      : null,
    bookingLiveEmbedArmed: false,
  };
}

/**
 * Attach capability link text to matching page kinds when entitled.
 * Does not invent operational status for unavailable products.
 */
export function applyCapabilityLinksToDocument(input: {
  document: WebsitePageDocument;
  links: PageStudioCapabilityLinks;
  entitlements: PageStudioEntitlementSnapshot;
}):
  | { ok: true; document: WebsitePageDocument }
  | { ok: false; errorCode: string } {
  const doc = input.document;
  if (doc.kind === "booking") {
    const interop = validateBookingPageStudioInterop({
      document: doc,
      expectedOrganizationId: doc.organizationId,
      bookingPath: input.links.bookingPath,
    });
    if (!interop.ok) {
      return { ok: false, errorCode: interop.reason };
    }
  }

  const lines: string[] = [];
  if (doc.kind === "booking" && input.links.bookingPath) {
    lines.push(`Booking: ${input.links.bookingPath}`);
  }
  if (doc.kind === "booking" && input.links.rentalPath) {
    lines.push(`Rental: ${input.links.rentalPath}`);
  }
  if (doc.kind === "product" && input.links.productPath) {
    lines.push(`Products: ${input.links.productPath}`);
  }
  if (doc.kind === "product" && input.links.checkoutPath) {
    lines.push(`Checkout: ${input.links.checkoutPath}`);
  }
  if (input.links.connectPath && isPageStudioCapabilityActive(input.entitlements, "connect_integrations")) {
    lines.push(`Connect: ${input.links.connectPath}`);
  }
  if (lines.length === 0) {
    return { ok: true, document: doc };
  }

  const sanitized = sanitizeWebsitePageDocument({
    ...doc,
    locales: doc.locales.map((variant, index) =>
      index === 0
        ? {
            ...variant,
            bodyText: `${variant.bodyText}\n\n${lines.join("\n")}`.slice(0, 8000),
          }
        : variant,
    ),
  });
  if (!sanitized.ok) {
    return { ok: false, errorCode: sanitized.errorCode };
  }
  return { ok: true, document: sanitized.document };
}
