/**
 * Rental reservation lifecycle — shared Core engine with Booking.
 * No SQL apply; pure domain transitions for APP / Connect / Kompis.
 */

import type {
  ExternalPaymentStatus,
  RentalLifecycleStatus,
  RentalReservation,
} from "./types";
import { MERCHANT_PAYMENT_POLICY } from "./types";

export type RentalTransition =
  | { type: "request" }
  | { type: "hold" }
  | { type: "submit_for_approval" }
  | { type: "confirm" }
  | { type: "prepare_handover" }
  | { type: "start_use" }
  | { type: "mark_return_due" }
  | { type: "mark_returned" }
  | { type: "enter_maintenance" }
  | { type: "complete" }
  | { type: "cancel" }
  | { type: "expire" }
  | { type: "flag_extension_conflict" }
  | { type: "set_external_payment"; status: ExternalPaymentStatus }
  | { type: "set_deposit"; status: ExternalPaymentStatus }
  | { type: "complete_condition_checklist" }
  | { type: "add_photo_evidence"; count?: number };

const ALLOWED: Record<RentalLifecycleStatus, ReadonlySet<RentalTransition["type"]>> = {
  draft: new Set(["request", "cancel", "set_external_payment", "set_deposit"]),
  requested: new Set(["hold", "submit_for_approval", "confirm", "cancel", "expire"]),
  held: new Set(["submit_for_approval", "confirm", "cancel", "expire"]),
  pending_approval: new Set(["confirm", "cancel", "expire"]),
  confirmed: new Set([
    "prepare_handover",
    "cancel",
    "set_external_payment",
    "set_deposit",
    "complete_condition_checklist",
    "add_photo_evidence",
  ]),
  handover_ready: new Set([
    "start_use",
    "cancel",
    "set_external_payment",
    "set_deposit",
    "complete_condition_checklist",
    "add_photo_evidence",
  ]),
  in_use: new Set([
    "mark_return_due",
    "mark_returned",
    "flag_extension_conflict",
    "set_external_payment",
    "set_deposit",
    "add_photo_evidence",
  ]),
  return_due: new Set([
    "mark_returned",
    "enter_maintenance",
    "flag_extension_conflict",
    "set_external_payment",
    "set_deposit",
    "add_photo_evidence",
  ]),
  returned: new Set([
    "enter_maintenance",
    "complete",
    "set_external_payment",
    "set_deposit",
    "complete_condition_checklist",
    "add_photo_evidence",
  ]),
  maintenance: new Set(["complete", "cancel"]),
  completed: new Set([]),
  cancelled: new Set([]),
  expired: new Set([]),
  extension_conflict: new Set(["confirm", "cancel", "mark_return_due"]),
};

export const RENTAL_TERMINAL_STATUSES: readonly RentalLifecycleStatus[] = [
  "completed",
  "cancelled",
  "expired",
] as const;

export type RentalLifecycleResult =
  | { ok: true; reservation: RentalReservation; event: string }
  | { ok: false; code: string; message: string };

export function isRentalTerminal(status: RentalLifecycleStatus): boolean {
  return (RENTAL_TERMINAL_STATUSES as readonly string[]).includes(status);
}

export function applyRentalTransition(
  reservation: RentalReservation,
  transition: RentalTransition,
  nowIso = new Date().toISOString(),
): RentalLifecycleResult {
  const allowed = ALLOWED[reservation.status];
  if (!allowed.has(transition.type)) {
    return {
      ok: false,
      code: "invalid_transition",
      message: `Cannot ${transition.type} from ${reservation.status}`,
    };
  }

  if (
    transition.type === "set_external_payment" ||
    transition.type === "set_deposit"
  ) {
    if (MERCHANT_PAYMENT_POLICY.aipifyCollectsMerchantFunds) {
      return {
        ok: false,
        code: "merchant_payment_policy_violation",
        message: "Aipify must not collect merchant rental funds",
      };
    }
    const patch =
      transition.type === "set_external_payment"
        ? { externalPaymentStatus: transition.status }
        : { depositStatus: transition.status };
    return {
      ok: true,
      event:
        transition.type === "set_external_payment"
          ? "external_payment_status_updated"
          : "deposit_status_updated",
      reservation: {
        ...reservation,
        ...patch,
        updatedAtIso: nowIso,
      },
    };
  }

  if (transition.type === "complete_condition_checklist") {
    return {
      ok: true,
      event: "condition_checklist_completed",
      reservation: {
        ...reservation,
        conditionChecklistComplete: true,
        updatedAtIso: nowIso,
      },
    };
  }

  if (transition.type === "add_photo_evidence") {
    const add = transition.count ?? 1;
    return {
      ok: true,
      event: "photo_evidence_added",
      reservation: {
        ...reservation,
        photoEvidenceCount: Math.max(0, reservation.photoEvidenceCount + add),
        updatedAtIso: nowIso,
      },
    };
  }

  let nextStatus: RentalLifecycleStatus = reservation.status;
  let event: string = transition.type;
  let maintenanceBlock = reservation.maintenanceBlock;

  switch (transition.type) {
    case "request":
      nextStatus = "requested";
      event = "rental_requested";
      break;
    case "hold":
      nextStatus = "held";
      event = "rental_held";
      break;
    case "submit_for_approval":
      nextStatus = "pending_approval";
      event = "rental_pending_approval";
      break;
    case "confirm":
      nextStatus = "confirmed";
      event = "rental_confirmed";
      break;
    case "prepare_handover":
      nextStatus = "handover_ready";
      event = "rental_handover_ready";
      break;
    case "start_use":
      nextStatus = "in_use";
      event = "rental_in_use";
      break;
    case "mark_return_due":
      nextStatus = "return_due";
      event = "rental_return_due";
      break;
    case "mark_returned":
      nextStatus = "returned";
      event = "rental_returned";
      break;
    case "enter_maintenance":
      nextStatus = "maintenance";
      maintenanceBlock = true;
      event = "rental_maintenance";
      break;
    case "complete":
      nextStatus = "completed";
      event = "rental_completed";
      break;
    case "cancel":
      nextStatus = "cancelled";
      event = "rental_cancelled";
      break;
    case "expire":
      nextStatus = "expired";
      event = "rental_expired";
      break;
    case "flag_extension_conflict":
      nextStatus = "extension_conflict";
      event = "rental_extension_conflict";
      break;
  }

  return {
    ok: true,
    event,
    reservation: {
      ...reservation,
      status: nextStatus,
      maintenanceBlock,
      updatedAtIso: nowIso,
    },
  };
}

export function createRentalReservationDraft(input: {
  reservationId: string;
  tenantId: string;
  assetObjectId: string;
  customerRef: string;
  startUtcIso: string;
  endUtcIso: string;
  timezone?: string;
  quantity?: number;
  idempotencyKey: string;
  correlationId: string;
}): RentalReservation {
  const now = new Date().toISOString();
  return {
    reservationId: input.reservationId,
    tenantId: input.tenantId,
    assetObjectId: input.assetObjectId,
    customerRef: input.customerRef,
    status: "draft",
    startUtcIso: input.startUtcIso,
    endUtcIso: input.endUtcIso,
    quantity: input.quantity ?? 1,
    timezone: input.timezone ?? "Europe/Oslo",
    externalPaymentStatus: "none",
    depositStatus: "none",
    conditionChecklistComplete: false,
    photoEvidenceCount: 0,
    maintenanceBlock: false,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    createdAtIso: now,
    updatedAtIso: now,
  };
}

export function rentalOverlaps(
  a: { startUtcIso: string; endUtcIso: string },
  b: { startUtcIso: string; endUtcIso: string },
): boolean {
  const aStart = Date.parse(a.startUtcIso);
  const aEnd = Date.parse(a.endUtcIso);
  const bStart = Date.parse(b.startUtcIso);
  const bEnd = Date.parse(b.endUtcIso);
  if ([aStart, aEnd, bStart, bEnd].some((n) => Number.isNaN(n))) return false;
  return aStart < bEnd && bStart < aEnd;
}
