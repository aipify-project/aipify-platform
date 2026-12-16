/**
 * Server-side durable booking repository — RPC only, never direct table access.
 * Fail-closed until V7 writer RPCs are applied.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingWritersReady } from "./durable-runtime";

export type DurableHoldInput = {
  serviceId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  startAtIso: string;
  endAtIso: string;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  timezone: string;
  holdExpiresAtIso: string | null;
  idempotencyKey: string;
  correlationId: string;
  paymentRequired?: boolean;
};

export type DurableWriteResult =
  | { ok: true; replay: boolean; reservation: Record<string, unknown>; evidenceSource: "durable_sql" }
  | {
      ok: false;
      code: string;
      evidenceSource: "unavailable" | "durable_sql";
      message: string;
    };

export async function durableHoldReservation(
  supabase: SupabaseClient,
  input: DurableHoldInput,
): Promise<DurableWriteResult> {
  if (!bookingWritersReady()) {
    return {
      ok: false,
      code: "writers_not_applied",
      evidenceSource: "unavailable",
      message:
        "Durable booking writers are not applied. Fixture values are not returned as LIVE.",
    };
  }

  const { data, error } = await supabase.rpc("booking_v2_hold_reservation", {
    p_service_id: input.serviceId,
    p_staff_id: input.staffId,
    p_resource_id: input.resourceId,
    p_customer_ref: input.customerRef,
    p_start: input.startAtIso,
    p_end: input.endAtIso,
    p_buffer_before: input.bufferBeforeMinutes,
    p_buffer_after: input.bufferAfterMinutes,
    p_timezone: input.timezone,
    p_hold_expires_at: input.holdExpiresAtIso,
    p_idempotency_key: input.idempotencyKey,
    p_correlation_id: input.correlationId,
    p_payment_required: Boolean(input.paymentRequired),
  });

  if (error) {
    return {
      ok: false,
      code: "rpc_error",
      evidenceSource: "unavailable",
      message: error.message,
    };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "hold_rejected"),
      evidenceSource: "durable_sql",
      message: "Hold rejected by durable overlap/idempotency gate.",
    };
  }

  return {
    ok: true,
    replay: Boolean(payload.replay),
    reservation: (payload.reservation ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}

export async function durableListReservations(
  supabase: SupabaseClient,
  limit = 50,
): Promise<
  | { ok: true; rows: unknown[]; evidenceSource: "durable_sql" }
  | { ok: false; code: string; evidenceSource: "unavailable"; message: string }
> {
  if (!bookingWritersReady()) {
    return {
      ok: false,
      code: "writers_not_applied",
      evidenceSource: "unavailable",
      message: "Durable list unavailable until V7 writer RPCs are applied.",
    };
  }

  const { data, error } = await supabase.rpc("booking_v2_list_reservations", {
    p_limit: limit,
  });

  if (error) {
    return {
      ok: false,
      code: "rpc_error",
      evidenceSource: "unavailable",
      message: error.message,
    };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "list_rejected"),
      evidenceSource: "unavailable",
      message: "Durable list rejected.",
    };
  }

  return {
    ok: true,
    rows: Array.isArray(payload.rows) ? payload.rows : [],
    evidenceSource: "durable_sql",
  };
}
