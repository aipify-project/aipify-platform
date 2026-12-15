/**
 * Kompis Digital Receptionist contracts (V5) — Agent 5 surface for Agent 2 execution.
 * Returns actual availability from Core engines; never invents confirmations.
 * Sensitive writes are prepared for A2 authorization — not auto-executed here.
 */

import type { BookingServiceDefinition, BookingStaffSchedule } from "@/lib/appointment-booking-engine/v2";
import {
  getBookingAvailability,
  placeBookingHold,
  cancelCustomerBooking,
  rescheduleCustomerBooking,
  approveOrConfirmBooking,
  type BookingProductContext,
} from "./booking-product";
import {
  listRentalAvailability,
  createRentalReservation,
  type RentalProductContext,
} from "./rental-product";
import { hasPermission, type AppRole } from "../permissions";

export type KompisReceptionistAction =
  | "booking.search_availability"
  | "booking.prepare_hold"
  | "booking.prepare_cancel"
  | "booking.prepare_reschedule"
  | "booking.prepare_confirm"
  | "rental.search_availability"
  | "rental.prepare_reservation";

export type KompisActionProposal = {
  action: KompisReceptionistAction;
  requiresHumanConfirmation: boolean;
  riskLevel: 0 | 1 | 2;
  payload: Record<string, unknown>;
  explanation: string;
};

export type KompisActionResult =
  | { ok: true; proposal?: KompisActionProposal; data?: unknown; executed?: boolean }
  | { ok: false; code: string; message: string };

/** Availability is executed read-only; writes return proposals unless explicitly approved. */
export function kompisSearchBookingAvailability(input: {
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  staff: BookingStaffSchedule;
  dayLocal: { year: number; month: number; day: number };
}): KompisActionResult {
  if (!hasPermission(input.ctx.role, "booking.view")) {
    return { ok: false, code: "permission_denied", message: "Missing booking.view" };
  }
  const result = getBookingAvailability(input);
  if (!result.ok) {
    return { ok: false, code: result.code, message: "Availability unavailable" };
  }
  return {
    ok: true,
    executed: true,
    data: {
      slots: result.slots,
      invented: false,
      source: "appointment_booking_engine_v2.listAvailabilitySlots",
    },
  };
}

export function kompisPrepareBookingHold(input: {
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
  /** Only true after A2 authorization + tenant approval rules. */
  authorizedExecute?: boolean;
}): KompisActionResult {
  if (!hasPermission(input.ctx.role, "booking.manage_appointments")) {
    return { ok: false, code: "permission_denied", message: "Missing booking.manage_appointments" };
  }

  const proposal: KompisActionProposal = {
    action: "booking.prepare_hold",
    requiresHumanConfirmation: input.ctx.policy.approvalMode === "manual",
    riskLevel: 2,
    payload: {
      reservationId: input.reservationId,
      serviceId: input.service.serviceId,
      startUtcIso: input.startUtcIso,
      staffId: input.staffId,
      resourceId: input.resourceId,
      customerRef: input.customerRef,
    },
    explanation: "Prepare a booking hold from actual Core availability. Confirmation requires approval rules.",
  };

  if (!input.authorizedExecute) {
    return { ok: true, proposal, executed: false };
  }

  const held = placeBookingHold(input);
  if (!held.ok) {
    return {
      ok: false,
      code: String(held.reason),
      message: "Hold rejected — availability or policy blocked the request",
    };
  }
  return { ok: true, proposal, executed: true, data: held };
}

export function kompisPrepareBookingCancel(input: {
  ctx: BookingProductContext;
  reservationId: string;
  authorizedExecute?: boolean;
}): KompisActionResult {
  const proposal: KompisActionProposal = {
    action: "booking.prepare_cancel",
    requiresHumanConfirmation: true,
    riskLevel: 2,
    payload: { reservationId: input.reservationId },
    explanation: "Cancel uses Core reservation engine — no invented confirmation.",
  };
  if (!input.authorizedExecute) return { ok: true, proposal, executed: false };
  const result = cancelCustomerBooking(input);
  if (!result.ok) {
    return { ok: false, code: String(result.reason), message: "Cancel rejected" };
  }
  return { ok: true, proposal, executed: true, data: result };
}

export function kompisPrepareBookingReschedule(input: {
  ctx: BookingProductContext;
  reservationId: string;
  service: BookingServiceDefinition;
  newStartUtcIso: string;
  authorizedExecute?: boolean;
}): KompisActionResult {
  const proposal: KompisActionProposal = {
    action: "booking.prepare_reschedule",
    requiresHumanConfirmation: true,
    riskLevel: 2,
    payload: {
      reservationId: input.reservationId,
      newStartUtcIso: input.newStartUtcIso,
    },
    explanation: "Reschedule revalidates availability in Core before write.",
  };
  if (!input.authorizedExecute) return { ok: true, proposal, executed: false };
  const result = rescheduleCustomerBooking(input);
  if (!result.ok) {
    return { ok: false, code: String(result.reason), message: "Reschedule rejected" };
  }
  return { ok: true, proposal, executed: true, data: result };
}

export function kompisPrepareBookingConfirm(input: {
  ctx: BookingProductContext;
  reservationId: string;
  role: AppRole;
  authorizedExecute?: boolean;
}): KompisActionResult {
  if (!hasPermission(input.role, "booking.approve_holds") && input.ctx.policy.approvalMode === "manual") {
    return { ok: false, code: "permission_denied", message: "Approval permission required" };
  }
  const proposal: KompisActionProposal = {
    action: "booking.prepare_confirm",
    requiresHumanConfirmation: input.ctx.policy.approvalMode === "manual",
    riskLevel: 2,
    payload: { reservationId: input.reservationId },
    explanation: "Confirm only after hold exists and approval rules pass — never invent confirmation.",
  };
  if (!input.authorizedExecute) return { ok: true, proposal, executed: false };
  const result = approveOrConfirmBooking(input);
  if (!result.ok) {
    return { ok: false, code: String(result.reason), message: "Confirm rejected" };
  }
  return { ok: true, proposal, executed: true, data: result };
}

export function kompisSearchRentalAvailability(input: {
  ctx: RentalProductContext;
  assetObjectId: string;
  startUtcIso: string;
  endUtcIso: string;
}): KompisActionResult {
  if (!hasPermission(input.ctx.role, "rental.view")) {
    return { ok: false, code: "permission_denied", message: "Missing rental.view" };
  }
  const result = listRentalAvailability(input);
  if (!result.ok) return { ok: false, code: result.code, message: "Rental availability unavailable" };
  return {
    ok: true,
    executed: true,
    data: { available: result.available, invented: false },
  };
}

export function kompisPrepareRentalReservation(input: {
  ctx: RentalProductContext;
  reservationId: string;
  assetObjectId: string;
  customerRef: string;
  startUtcIso: string;
  endUtcIso: string;
  idempotencyKey: string;
  correlationId: string;
  authorizedExecute?: boolean;
}): KompisActionResult {
  const proposal: KompisActionProposal = {
    action: "rental.prepare_reservation",
    requiresHumanConfirmation: true,
    riskLevel: 2,
    payload: {
      reservationId: input.reservationId,
      assetObjectId: input.assetObjectId,
      startUtcIso: input.startUtcIso,
      endUtcIso: input.endUtcIso,
    },
    explanation: "Rental reservation draft prepared from Core availability; humans approve.",
  };
  if (!input.authorizedExecute) return { ok: true, proposal, executed: false };
  const result = createRentalReservation({ ...input, requireApproval: true });
  if (!result.ok) return { ok: false, code: result.code, message: "Rental reservation rejected" };
  return { ok: true, proposal, executed: true, data: result };
}

/** Agent 2 handoff — capability catalog for inbound MCP authorization. */
export function buildKompisReceptionistCapabilityHandoff() {
  return {
    ownerAgent: 5,
    executorAgent: 2,
    capabilities: [
      "booking.search_availability",
      "booking.prepare_hold",
      "booking.prepare_cancel",
      "booking.prepare_reschedule",
      "booking.prepare_confirm",
      "rental.search_availability",
      "rental.prepare_reservation",
    ] as const,
    rules: {
      noInventedAvailability: true,
      noFalseConfirmations: true,
      writesRequireAuthorization: true,
      manualPathWorksWithoutKompis: true,
    },
  };
}
