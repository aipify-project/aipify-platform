/**
 * Licensed Booking / Rental / Commerce / Connect links for Page Studio.
 * Link-only embeds — never copy prices; never replace Kompis Web.
 */

import {
  BOOKING_APP_CANONICAL_PATH,
  buildBookingWebsiteEmbedHandoff,
  validateBookingPageStudioInterop,
} from "@/lib/appointment-booking-engine/v2/website-embed-handoff";
import {
  AIPIFY_BOOKING_PRODUCT_KEY,
  AIPIFY_RENTAL_PRODUCT_KEY,
} from "@/lib/aipify-booking-rental/types";
import {
  pageStudioBlocksForProduct,
  resolvePageStudioMount,
} from "@/lib/aipify-booking-rental/page-studio";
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
  /** A5 Page Studio mount paths when entitled — never invent LIVE widgets. */
  bookingMountPath: string | null;
  rentalMountPath: string | null;
};

export function resolvePageStudioCapabilityLinks(input: {
  organizationId: string;
  entitlements: PageStudioEntitlementSnapshot;
  installationId?: string | null;
  locale?: string;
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

  const installationId = input.installationId?.trim() || "";
  const locale = input.locale?.trim() || "";
  const bookingMount =
    bookingOk && installationId && locale
      ? resolvePageStudioMount({
          kind: "aipify_booking_widget",
          organizationId: input.organizationId,
          installationId,
          locale,
          entitlementActive: input.entitlements.activeProductKeys.includes(
            AIPIFY_BOOKING_PRODUCT_KEY,
          ),
        })
      : null;
  const rentalMount =
    rentalOk && installationId && locale
      ? resolvePageStudioMount({
          kind: "aipify_rental_inquiry",
          organizationId: input.organizationId,
          installationId,
          locale,
          entitlementActive: input.entitlements.activeProductKeys.includes(
            AIPIFY_RENTAL_PRODUCT_KEY,
          ),
        })
      : null;

  // Ensure A5 block catalogs remain discoverable for entitled products.
  void pageStudioBlocksForProduct(AIPIFY_BOOKING_PRODUCT_KEY);
  void pageStudioBlocksForProduct(AIPIFY_RENTAL_PRODUCT_KEY);

  return {
    bookingPath:
      bookingHandoff?.ok === true ? bookingHandoff.handoff.embed.bookingPath : null,
    rentalPath: rentalOk
      ? input.overrides?.rentalPath?.startsWith("/")
        ? input.overrides.rentalPath
        : "/app/rental"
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
    bookingMountPath: bookingMount?.ok === true ? bookingMount.mountPath : null,
    rentalMountPath: rentalMount?.ok === true ? rentalMount.mountPath : null,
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
