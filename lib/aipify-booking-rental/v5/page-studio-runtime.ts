/**
 * Page Studio Booking/Rental runtime contracts for Agent 4.
 * Published components must bind to Core availability/reservation — not static demos.
 */

import { resolvePageStudioMount, type PageStudioBlockKind } from "../page-studio";
import {
  getBookingAvailability,
  placeBookingHold,
  type BookingProductContext,
} from "./booking-product";
import {
  listRentalAvailability,
  createRentalReservation,
  type RentalProductContext,
} from "./rental-product";
import type { BookingServiceDefinition, BookingStaffSchedule } from "@/lib/appointment-booking-engine/v2";

export type PageStudioRuntimeSession = {
  kind: PageStudioBlockKind;
  organizationId: string;
  installationId: string;
  locale: string;
  entitlementActive: boolean;
  boundToCore: true;
  demoMode: false;
};

export function openPageStudioRuntimeSession(input: {
  kind: PageStudioBlockKind;
  organizationId: string;
  installationId: string;
  locale: string;
  entitlementActive: boolean;
}):
  | { ok: true; session: PageStudioRuntimeSession; mount: ReturnType<typeof resolvePageStudioMount> }
  | { ok: false; code: string } {
  const mount = resolvePageStudioMount(input);
  if (!mount.ok) return { ok: false, code: mount.code };
  return {
    ok: true,
    mount,
    session: {
      kind: input.kind,
      organizationId: input.organizationId,
      installationId: input.installationId,
      locale: input.locale,
      entitlementActive: input.entitlementActive,
      boundToCore: true,
      demoMode: false,
    },
  };
}

export function pageStudioFetchBookingAvailability(input: {
  session: PageStudioRuntimeSession;
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  staff: BookingStaffSchedule;
  dayLocal: { year: number; month: number; day: number };
}) {
  if (input.session.kind !== "aipify_booking_widget") {
    return { ok: false as const, code: "wrong_block" };
  }
  if (!input.session.entitlementActive || input.session.demoMode) {
    return { ok: false as const, code: "entitlement_or_demo_blocked" };
  }
  return getBookingAvailability({
    ctx: input.ctx,
    service: input.service,
    staff: input.staff,
    dayLocal: input.dayLocal,
  });
}

export function pageStudioSubmitBookingHold(input: {
  session: PageStudioRuntimeSession;
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  reservationId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  startUtcIso: string;
  timezone: string;
  idempotencyKey: string;
  correlationId: string;
}) {
  if (input.session.kind !== "aipify_booking_widget") {
    return { ok: false as const, reason: "wrong_block" };
  }
  if (!input.session.entitlementActive) {
    return { ok: false as const, reason: "entitlement_inactive" };
  }
  return placeBookingHold(input);
}

export function pageStudioFetchRentalAvailability(input: {
  session: PageStudioRuntimeSession;
  ctx: RentalProductContext;
  assetObjectId: string;
  startUtcIso: string;
  endUtcIso: string;
}) {
  if (input.session.kind !== "aipify_rental_inquiry") {
    return { ok: false as const, code: "wrong_block" };
  }
  if (!input.session.entitlementActive) {
    return { ok: false as const, code: "entitlement_inactive" };
  }
  return listRentalAvailability(input);
}

export function pageStudioSubmitRentalInquiry(input: {
  session: PageStudioRuntimeSession;
  ctx: RentalProductContext;
  reservationId: string;
  assetObjectId: string;
  customerRef: string;
  startUtcIso: string;
  endUtcIso: string;
  idempotencyKey: string;
  correlationId: string;
}) {
  if (input.session.kind !== "aipify_rental_inquiry") {
    return { ok: false as const, code: "wrong_block" };
  }
  if (!input.session.entitlementActive) {
    return { ok: false as const, code: "entitlement_inactive" };
  }
  return createRentalReservation({ ...input, requireApproval: true });
}

export function buildPageStudioAgent4Handoff() {
  return {
    ownerAgent: 5,
    rendererAgent: 4,
    blocks: ["aipify_booking_widget", "aipify_rental_inquiry", "aipify_calendar_availability"] as const,
    rules: {
      noStaticDemoAvailability: true,
      mustBindInstallationAndEntitlement: true,
      coreFunctions: [
        "pageStudioFetchBookingAvailability",
        "pageStudioSubmitBookingHold",
        "pageStudioFetchRentalAvailability",
        "pageStudioSubmitRentalInquiry",
      ],
    },
  };
}
