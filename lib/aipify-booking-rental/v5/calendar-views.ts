/**
 * Shared calendar experience — day/week/month views over Booking + Rental.
 * Projects onto existing calendar-management; no second authoritative store.
 */

import type { BookingCalendarProjection } from "@/lib/appointment-booking-engine/v2";
import type { CalendarBlockDraft } from "../calendar-bridge";

export type CalendarViewMode = "day" | "week" | "month";

export type SharedCalendarEntry = {
  id: string;
  source: "booking" | "rental";
  title: string;
  startUtcIso: string;
  endUtcIso: string;
  status: string;
  staffId: string | null;
  resourceId: string | null;
  timezone: string;
  syncStatus: "local_projection" | "external_pending" | "external_synced" | "conflict";
};

export type SharedCalendarView = {
  mode: CalendarViewMode;
  rangeStartUtcIso: string;
  rangeEndUtcIso: string;
  timezone: string;
  entries: SharedCalendarEntry[];
  conflicts: Array<{ a: string; b: string; reason: string }>;
  filters: {
    staffIds: string[] | null;
    resourceIds: string[] | null;
  };
};

function inRange(
  start: string,
  end: string,
  rangeStart: string,
  rangeEnd: string,
): boolean {
  return Date.parse(start) < Date.parse(rangeEnd) && Date.parse(end) > Date.parse(rangeStart);
}

export function buildSharedCalendarView(input: {
  mode: CalendarViewMode;
  rangeStartUtcIso: string;
  rangeEndUtcIso: string;
  timezone: string;
  bookingProjections: BookingCalendarProjection[];
  rentalBlocks: CalendarBlockDraft[];
  staffIds?: string[] | null;
  resourceIds?: string[] | null;
}): SharedCalendarView {
  const staffFilter = input.staffIds ?? null;
  const resourceFilter = input.resourceIds ?? null;

  const bookingEntries: SharedCalendarEntry[] = input.bookingProjections
    .filter((p) =>
      inRange(
        p.event.starts_at,
        p.event.ends_at,
        input.rangeStartUtcIso,
        input.rangeEndUtcIso,
      ),
    )
    .map((p) => ({
      id: p.event.id,
      source: "booking" as const,
      title: p.event.title,
      startUtcIso: p.event.starts_at,
      endUtcIso: p.event.ends_at,
      status: p.event.status,
      staffId: null,
      resourceId: null,
      timezone: input.timezone,
      syncStatus: "local_projection" as const,
    }));

  const rentalEntries: SharedCalendarEntry[] = input.rentalBlocks
    .filter((b) =>
      inRange(b.startUtcIso, b.endUtcIso, input.rangeStartUtcIso, input.rangeEndUtcIso),
    )
    .map((b) => ({
      id: `rental:${b.sourceId}`,
      source: "rental" as const,
      title: b.title,
      startUtcIso: b.startUtcIso,
      endUtcIso: b.endUtcIso,
      status: "busy",
      staffId: null,
      resourceId: b.canonicalResourceId,
      timezone: input.timezone,
      syncStatus: "local_projection" as const,
    }));

  let entries = [...bookingEntries, ...rentalEntries];
  if (staffFilter) {
    entries = entries.filter((e) => e.staffId == null || staffFilter.includes(e.staffId));
  }
  if (resourceFilter) {
    entries = entries.filter(
      (e) => e.resourceId == null || resourceFilter.includes(e.resourceId),
    );
  }
  entries.sort((a, b) => Date.parse(a.startUtcIso) - Date.parse(b.startUtcIso));

  const conflicts: SharedCalendarView["conflicts"] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]!;
      const b = entries[j]!;
      if (a.source === b.source && a.source === "booking") continue;
      const sameResource =
        a.resourceId && b.resourceId && a.resourceId === b.resourceId;
      if (!sameResource) continue;
      if (
        Date.parse(a.startUtcIso) < Date.parse(b.endUtcIso) &&
        Date.parse(b.startUtcIso) < Date.parse(a.endUtcIso)
      ) {
        conflicts.push({
          a: a.id,
          b: b.id,
          reason: "cross_product_or_resource_overlap",
        });
        a.syncStatus = "conflict";
        b.syncStatus = "conflict";
      }
    }
  }

  return {
    mode: input.mode,
    rangeStartUtcIso: input.rangeStartUtcIso,
    rangeEndUtcIso: input.rangeEndUtcIso,
    timezone: input.timezone,
    entries,
    conflicts,
    filters: { staffIds: staffFilter, resourceIds: resourceFilter },
  };
}

/** External calendar adapter status — never invents live sync. */
export type ExternalCalendarAdapterStatus = {
  provider: "google" | "microsoft" | "apple_ical";
  connected: boolean;
  syncState: "not_configured" | "pending_auth" | "read_only_ok" | "write_blocked" | "stale";
  lastSyncedAtIso: string | null;
  notes: string;
};

export function listExternalCalendarAdapterStatuses(): readonly ExternalCalendarAdapterStatus[] {
  return [
    {
      provider: "google",
      connected: false,
      syncState: "not_configured",
      lastSyncedAtIso: null,
      notes: "Uses existing Context Engine / Universal Calendar OAuth — pending tenant connect.",
    },
    {
      provider: "microsoft",
      connected: false,
      syncState: "not_configured",
      lastSyncedAtIso: null,
      notes: "Uses existing Context Engine Microsoft adapter when authorized.",
    },
    {
      provider: "apple_ical",
      connected: false,
      syncState: "not_configured",
      lastSyncedAtIso: null,
      notes: "iCal is not real-time; stale availability must block instant confirmation.",
    },
  ] as const;
}
