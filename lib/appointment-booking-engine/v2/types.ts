/**
 * Booking / Calendar Operational Foundation V2 — domain contracts.
 * Feature owner: CUSTOMER APP (Agent 5).
 * Durable SQL not claimed until owner YES + apply evidence.
 */

export const BOOKING_ENGINE_CONTRACT_VERSION = "2.0.0" as const;
export const BOOKING_ENGINE_CONTRACT_ID =
  "agent5.booking_calendar.engine.v2" as const;

/** Explicit durable gate — false until YES pack applied and verified. */
/** Flipped true after Production overlap SQL apply+verify (V6 YES 2026-12-16). */
export const BOOKING_DURABLE_SAFETY_VERIFIED = true as const;

/** Activation gate — no customer booking LIVE until auth + approval. */
export const BOOKING_ACTIVATION_ENABLED = false as const;

export const BOOKING_RESERVATION_STATUSES = [
  "hold",
  "pending_payment",
  "confirmed",
  "cancelled",
  "expired",
  "rescheduled",
] as const;

export type BookingReservationStatus =
  (typeof BOOKING_RESERVATION_STATUSES)[number];

export type BookingServiceDefinition = {
  serviceId: string;
  tenantId: string;
  title: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  capacity: number;
  timezone: string;
  paymentRequired: boolean;
  amountMinor: number | null;
  currency: string;
};

export type BookingStaffSchedule = {
  staffId: string;
  tenantId: string;
  timezone: string;
  /** 0=Sunday … 6=Saturday — weekly windows in local wall time HH:mm */
  weeklyWindows: readonly {
    dayOfWeek: number;
    startLocal: string;
    endLocal: string;
  }[];
  closures: readonly {
    startUtcIso: string;
    endUtcIso: string;
    reason: string;
  }[];
};

export type BookingResourceSchedule = {
  resourceId: string;
  tenantId: string;
  capacity: number;
  timezone: string;
  closures: readonly {
    startUtcIso: string;
    endUtcIso: string;
    reason: string;
  }[];
};

export type BookingTimeRangeUtc = {
  startUtcIso: string;
  endUtcIso: string;
};

export type BookingReservation = {
  reservationId: string;
  tenantId: string;
  serviceId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  status: BookingReservationStatus;
  range: BookingTimeRangeUtc;
  timezone: string;
  holdExpiresAtIso: string | null;
  paymentRequired: boolean;
  paymentVerified: boolean;
  providerPaymentRef: string | null;
  idempotencyKey: string;
  correlationId: string;
  reminderIntentEmitted: boolean;
  createdAtIso: string;
  updatedAtIso: string;
};

export type BookingReminderIntent = {
  intentId: string;
  tenantId: string;
  reservationId: string;
  channelHint: "email" | "in_app" | "sms";
  scheduledForIso: string;
  /** Always false until A3 + owner YES. */
  sendArmed: false;
  idempotencyKey: string;
};

export type BookingDurableMode =
  | "contract_only"
  | "fixture_memory"
  | "durable_sql_verified";
