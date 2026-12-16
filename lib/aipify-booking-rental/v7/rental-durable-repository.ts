/**
 * Server-side rental durable repository — RPC only.
 * Fail-closed until RENTAL_DURABLE_SCHEMA_APPLIED after owner YES + Staging verify.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { rentalDurableReady } from "./durable-runtime";

export type RentalHoldInput = {
  assetId: string;
  customerRef: string;
  startAtIso: string;
  endAtIso: string;
  timezone: string;
  holdExpiresAtIso: string | null;
  idempotencyKey: string;
  correlationId: string;
};

export type RentalFailResult = {
  ok: false;
  code: string;
  evidenceSource: "unavailable" | "durable_sql";
  message: string;
};

export type RentalWriteResult =
  | { ok: true; replay: boolean; reservation: Record<string, unknown>; evidenceSource: "durable_sql" }
  | RentalFailResult;

function schemaGateFailure(message: string): RentalFailResult {
  return {
    ok: false,
    code: "rental_schema_not_applied",
    evidenceSource: "unavailable",
    message,
  };
}

export async function rentalUpsertAsset(
  supabase: SupabaseClient,
  input: {
    assetKey: string;
    title: string;
    status?: string;
    canonicalResourceId?: string | null;
    category?: string | null;
    timezone?: string;
  },
): Promise<
  | { ok: true; asset: Record<string, unknown>; evidenceSource: "durable_sql" }
  | { ok: false; code: string; evidenceSource: "unavailable" | "durable_sql"; message: string }
> {
  if (!rentalDurableReady()) {
    return schemaGateFailure(
      "Rental durable schema is not applied. Fixture inventory is not returned as LIVE.",
    );
  }

  const { data, error } = await supabase.rpc("rental_v1_upsert_asset", {
    p_asset_key: input.assetKey,
    p_title: input.title,
    p_status: input.status ?? "draft",
    p_canonical_resource_id: input.canonicalResourceId ?? null,
    p_category: input.category ?? null,
    p_timezone: input.timezone ?? "UTC",
  });

  if (error) {
    return { ok: false, code: "rpc_error", evidenceSource: "unavailable", message: error.message };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "upsert_rejected"),
      evidenceSource: "durable_sql",
      message: "Asset upsert rejected.",
    };
  }

  return {
    ok: true,
    asset: (payload.asset ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}

export async function rentalHoldReservation(
  supabase: SupabaseClient,
  input: RentalHoldInput,
): Promise<RentalWriteResult> {
  if (!rentalDurableReady()) {
    return schemaGateFailure(
      "Rental durable writers are not applied. Fixture holds are not returned as LIVE.",
    );
  }

  const { data, error } = await supabase.rpc("rental_v1_hold_reservation", {
    p_asset_id: input.assetId,
    p_customer_ref: input.customerRef,
    p_start: input.startAtIso,
    p_end: input.endAtIso,
    p_timezone: input.timezone,
    p_hold_expires_at: input.holdExpiresAtIso,
    p_idempotency_key: input.idempotencyKey,
    p_correlation_id: input.correlationId,
  });

  if (error) {
    return { ok: false, code: "rpc_error", evidenceSource: "unavailable", message: error.message };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "hold_rejected"),
      evidenceSource: "durable_sql",
      message: "Rental hold rejected by asset/busy/cross-product gate.",
    };
  }

  return {
    ok: true,
    replay: Boolean(payload.replay),
    reservation: (payload.reservation ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}

export async function rentalTransitionReservation(
  supabase: SupabaseClient,
  input: { reservationId: string; toStatus: string; expectedRevision: number },
): Promise<RentalWriteResult> {
  if (!rentalDurableReady()) {
    return schemaGateFailure("Rental durable schema is not applied.");
  }

  const { data, error } = await supabase.rpc("rental_v1_transition_reservation", {
    p_reservation_id: input.reservationId,
    p_to_status: input.toStatus,
    p_expected_revision: input.expectedRevision,
  });

  if (error) {
    return { ok: false, code: "rpc_error", evidenceSource: "unavailable", message: error.message };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "transition_rejected"),
      evidenceSource: "durable_sql",
      message: "Rental transition rejected.",
    };
  }

  return {
    ok: true,
    replay: false,
    reservation: (payload.reservation ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}

export async function rentalRecordHandoverEvent(
  supabase: SupabaseClient,
  input: {
    reservationId: string;
    eventType: string;
    notes?: string;
    photoCount?: number;
  },
): Promise<
  | { ok: true; event: Record<string, unknown>; evidenceSource: "durable_sql" }
  | { ok: false; code: string; evidenceSource: "unavailable" | "durable_sql"; message: string }
> {
  if (!rentalDurableReady()) {
    return schemaGateFailure("Rental durable schema is not applied.");
  }

  const { data, error } = await supabase.rpc("rental_v1_record_handover_event", {
    p_reservation_id: input.reservationId,
    p_event_type: input.eventType,
    p_notes: input.notes ?? "",
    p_photo_count: input.photoCount ?? 0,
  });

  if (error) {
    return { ok: false, code: "rpc_error", evidenceSource: "unavailable", message: error.message };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "handover_rejected"),
      evidenceSource: "durable_sql",
      message: "Handover event rejected.",
    };
  }

  return {
    ok: true,
    event: (payload.event ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}

export async function rentalAddMaintenanceBlock(
  supabase: SupabaseClient,
  input: { assetId: string; startAtIso: string; endAtIso: string; reason?: string },
): Promise<
  | { ok: true; block: Record<string, unknown>; evidenceSource: "durable_sql" }
  | { ok: false; code: string; evidenceSource: "unavailable" | "durable_sql"; message: string }
> {
  if (!rentalDurableReady()) {
    return schemaGateFailure("Rental durable schema is not applied.");
  }

  const { data, error } = await supabase.rpc("rental_v1_add_maintenance_block", {
    p_asset_id: input.assetId,
    p_start: input.startAtIso,
    p_end: input.endAtIso,
    p_reason: input.reason ?? "",
  });

  if (error) {
    return { ok: false, code: "rpc_error", evidenceSource: "unavailable", message: error.message };
  }

  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok !== true) {
    return {
      ok: false,
      code: String(payload.code ?? "maintenance_rejected"),
      evidenceSource: "durable_sql",
      message: "Maintenance block rejected.",
    };
  }

  return {
    ok: true,
    block: (payload.block ?? {}) as Record<string, unknown>,
    evidenceSource: "durable_sql",
  };
}
