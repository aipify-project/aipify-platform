/**
 * Bridge Booking V2 reservation engine ↔ V4 object-capacity / commercial scopes.
 * Does not replace V2; extends with independent product entitlement checks.
 */

import type { ProductEntitlementState, BookableObject } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY } from "./types";
import { assertCanEnableObject, countActiveObjects, capacityUsageTone } from "./capacity";
import { mapPriceToEntitlement, buildInactiveEntitlement } from "./commercial-handoff";
import { buildCapacityCompanionInsight } from "./kompis-tools";
import { assertChannelCapability } from "./connect-channel-matrix";
import { resolvePageStudioMount } from "./page-studio";

export function bookingEntitlementFromPrice(input: {
  tenantId: string;
  stripePriceId: string;
  subscriptionActive: boolean;
  expiresAtIso?: string | null;
}): ReturnType<typeof mapPriceToEntitlement> {
  return mapPriceToEntitlement({
    tenantId: input.tenantId,
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    stripePriceId: input.stripePriceId,
    subscriptionActive: input.subscriptionActive,
    expiresAtIso: input.expiresAtIso ?? null,
  });
}

export function bookingCapacitySnapshot(input: {
  entitlement: ProductEntitlementState;
  objects: readonly BookableObject[];
}) {
  const used = countActiveObjects(
    input.objects,
    AIPIFY_BOOKING_PRODUCT_KEY,
    input.entitlement.tenantId,
  );
  return {
    used,
    maxObjects: input.entitlement.maxObjects,
    tone: capacityUsageTone(used, input.entitlement.maxObjects),
    insight: buildCapacityCompanionInsight(input),
  };
}

export function gateBookingObjectEnablement(input: {
  entitlement: ProductEntitlementState;
  objects: readonly BookableObject[];
  candidate: BookableObject;
}) {
  return assertCanEnableObject(input);
}

export function gateBookingConnectHold(input: {
  entitlementActive: boolean;
  channel: "web_widget" | "page_studio" | "kompis_chat" | "partner_api";
}) {
  return assertChannelCapability({
    channel: input.channel,
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    capability: "create_hold",
    entitlementActive: input.entitlementActive,
  });
}

export function mountBookingPageStudio(input: {
  organizationId: string;
  installationId: string;
  locale: string;
  entitlementActive: boolean;
}) {
  return resolvePageStudioMount({
    kind: "aipify_booking_widget",
    ...input,
  });
}

export function defaultInactiveBookingEntitlement(tenantId: string): ProductEntitlementState {
  return buildInactiveEntitlement({
    tenantId,
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    tier: "solo",
  });
}
