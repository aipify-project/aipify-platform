/**
 * Shared Calendar projection — Booking durable rows + Rental durable blocks.
 * Fail-closed per family; never invent fixture calendar evidence as LIVE.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { bookingHoldToCalendarBlock, shouldWriteCalendarBlock } from "../calendar-bridge";
import type { CalendarBlockDraft } from "../calendar-bridge";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  RENTAL_DURABLE_SCHEMA_APPLIED,
  bookingWritersReady,
  rentalDurableReady,
  type EvidenceSource,
} from "./durable-runtime";
import { durableListReservations } from "./durable-repository";

export type SharedCalendarBlock = CalendarBlockDraft & {
  kind: "reservation" | "maintenance" | "booking";
  status: string;
};

export type SharedCalendarResult = {
  ok: boolean;
  fromIso: string;
  toIso: string;
  blocks: SharedCalendarBlock[];
  booking: {
    ready: boolean;
    writersApplied: boolean;
    evidenceSource: EvidenceSource;
    code?: string;
  };
  rental: {
    ready: boolean;
    schemaApplied: boolean;
    evidenceSource: EvidenceSource;
    code?: string;
  };
  evidenceSource: EvidenceSource;
};

function inRange(startIso: string, endIso: string, fromIso: string, toIso: string): boolean {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if ([start, end, from, to].some((n) => Number.isNaN(n))) return false;
  return start < to && from < end;
}

export async function loadSharedCalendarProjection(
  supabase: SupabaseClient,
  input: { fromIso: string; toIso: string; tenantIdFallback?: string },
): Promise<SharedCalendarResult> {
  const blocks: SharedCalendarBlock[] = [];
  let bookingEvidence: EvidenceSource = "unavailable";
  let rentalEvidence: EvidenceSource = "unavailable";
  let bookingCode: string | undefined;
  let rentalCode: string | undefined;

  if (bookingWritersReady()) {
    const listed = await durableListReservations(supabase, 200);
    if (listed.ok) {
      bookingEvidence = "durable_sql";
      for (const row of listed.rows) {
        const r = row as Record<string, unknown>;
        const status = String(r.status ?? "");
        if (!shouldWriteCalendarBlock(status)) continue;
        const startAt = String(r.start_at ?? "");
        const endAt = String(r.end_at ?? "");
        if (!inRange(startAt, endAt, input.fromIso, input.toIso)) continue;
        const draft = bookingHoldToCalendarBlock({
          hold: {
            holdId: String(r.id ?? ""),
            tenantId: String(r.tenant_id ?? input.tenantIdFallback ?? ""),
            objectId: String(r.service_id ?? r.id ?? ""),
            status,
            startUtcIso: startAt,
            endUtcIso: endAt,
            canonicalResourceId:
              r.resource_id == null ? null : String(r.resource_id),
          },
          title: "Booking reservation",
          canonicalResourceId: r.resource_id == null ? null : String(r.resource_id),
        });
        blocks.push({ ...draft, kind: "booking", status });
      }
    } else {
      bookingCode = listed.code;
    }
  } else {
    bookingCode = "writers_not_applied";
  }

  if (rentalDurableReady()) {
    const { data, error } = await supabase.rpc("rental_v1_list_calendar_blocks", {
      p_from: input.fromIso,
      p_to: input.toIso,
    });
    if (error) {
      rentalCode = "rpc_error";
    } else {
      const payload = (data ?? {}) as Record<string, unknown>;
      if (payload.ok === true) {
        rentalEvidence = "durable_sql";
        const raw = Array.isArray(payload.blocks) ? payload.blocks : [];
        for (const item of raw) {
          const b = item as Record<string, unknown>;
          const startAt = String(b.start_at ?? "");
          const endAt = String(b.end_at ?? "");
          blocks.push({
            source: "rental",
            sourceId: String(b.id ?? ""),
            tenantId: String(input.tenantIdFallback ?? ""),
            title: String(b.title ?? "Rental block"),
            startUtcIso: startAt,
            endUtcIso: endAt,
            busy: true,
            privateTitle: true,
            canonicalResourceId:
              b.canonical_resource_id == null
                ? null
                : String(b.canonical_resource_id),
            kind: String(b.kind ?? "reservation") === "maintenance" ? "maintenance" : "reservation",
            status: String(b.status ?? ""),
          });
        }
      } else {
        rentalCode = String(payload.code ?? "calendar_rejected");
      }
    }
  } else {
    rentalCode = "rental_schema_not_applied";
  }

  const bothUnavailable =
    bookingEvidence === "unavailable" && rentalEvidence === "unavailable";
  const evidenceSource: EvidenceSource = bothUnavailable
    ? "unavailable"
    : bookingEvidence === "durable_sql" || rentalEvidence === "durable_sql"
      ? "durable_sql"
      : "unavailable";

  return {
    ok: !bothUnavailable,
    fromIso: input.fromIso,
    toIso: input.toIso,
    blocks: blocks.sort((a, b) => a.startUtcIso.localeCompare(b.startUtcIso)),
    booking: {
      ready: bookingWritersReady(),
      writersApplied: BOOKING_V2_DURABLE_WRITERS_APPLIED,
      evidenceSource: bookingEvidence,
      code: bookingCode,
    },
    rental: {
      ready: rentalDurableReady(),
      schemaApplied: RENTAL_DURABLE_SCHEMA_APPLIED,
      evidenceSource: rentalEvidence,
      code: rentalCode,
    },
    evidenceSource,
  };
}
