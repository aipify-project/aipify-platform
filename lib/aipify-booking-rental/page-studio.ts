/**
 * Page Studio integration — Booking and Rental blocks.
 * Binds to installation + entitlement; never invents live payment.
 */

import type { AipifyBookableProductKey } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";

export const PAGE_STUDIO_BLOCK_KINDS = [
  "aipify_booking_widget",
  "aipify_rental_inquiry",
  "aipify_calendar_availability",
] as const;

export type PageStudioBlockKind = (typeof PAGE_STUDIO_BLOCK_KINDS)[number];

export type PageStudioBlockDefinition = {
  kind: PageStudioBlockKind;
  productKey: AipifyBookableProductKey | "calendar";
  titleKey: string;
  descriptionKey: string;
  defaultProps: Record<string, unknown>;
  requiresEntitlement: boolean;
};

export const PAGE_STUDIO_BOOKABLE_BLOCKS: readonly PageStudioBlockDefinition[] = [
  {
    kind: "aipify_booking_widget",
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    titleKey: "customerApp.aipifyBooking.pageStudio.bookingTitle",
    descriptionKey: "customerApp.aipifyBooking.pageStudio.bookingDescription",
    defaultProps: {
      showServices: true,
      showEmployees: true,
      requireConfirmation: true,
      collectDepositStatus: false,
    },
    requiresEntitlement: true,
  },
  {
    kind: "aipify_rental_inquiry",
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    titleKey: "customerApp.aipifyRental.pageStudio.rentalTitle",
    descriptionKey: "customerApp.aipifyRental.pageStudio.rentalDescription",
    defaultProps: {
      showAssetGallery: true,
      requireApproval: true,
      collectDepositStatus: true,
      aipifyChargesCustomer: false,
    },
    requiresEntitlement: true,
  },
  {
    kind: "aipify_calendar_availability",
    productKey: "calendar",
    titleKey: "customerApp.aipifyBooking.pageStudio.calendarTitle",
    descriptionKey: "customerApp.aipifyBooking.pageStudio.calendarDescription",
    defaultProps: {
      readOnlyPublic: true,
      hidePrivateTitles: true,
    },
    requiresEntitlement: false,
  },
] as const;

export type PageStudioMountRequest = {
  kind: PageStudioBlockKind;
  organizationId: string;
  installationId: string;
  locale: string;
  entitlementActive: boolean;
};

export type PageStudioMountResult =
  | {
      ok: true;
      kind: PageStudioBlockKind;
      mountPath: string;
      props: Record<string, unknown>;
    }
  | { ok: false; code: "unknown_block" | "entitlement_inactive" | "missing_installation" };

export function resolvePageStudioMount(request: PageStudioMountRequest): PageStudioMountResult {
  const def = PAGE_STUDIO_BOOKABLE_BLOCKS.find((b) => b.kind === request.kind);
  if (!def) return { ok: false, code: "unknown_block" };
  if (!request.installationId) return { ok: false, code: "missing_installation" };
  if (def.requiresEntitlement && !request.entitlementActive) {
    return { ok: false, code: "entitlement_inactive" };
  }

  const mountPath =
    def.productKey === AIPIFY_RENTAL_PRODUCT_KEY
      ? "/embed/rental"
      : def.productKey === "calendar"
        ? "/embed/calendar-availability"
        : "/embed/booking";

  return {
    ok: true,
    kind: def.kind,
    mountPath,
    props: {
      ...def.defaultProps,
      organizationId: request.organizationId,
      installationId: request.installationId,
      locale: request.locale,
      productKey: def.productKey,
    },
  };
}

export function pageStudioBlocksForProduct(
  productKey: AipifyBookableProductKey | "calendar",
): readonly PageStudioBlockDefinition[] {
  return PAGE_STUDIO_BOOKABLE_BLOCKS.filter((b) => b.productKey === productKey);
}
