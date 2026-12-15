/**
 * Availability projection — service + staff windows + buffers + closures.
 * Does not mutate calendars; overlays reservation holds for capacity.
 */

import { addMinutesIso, localWallToUtcIso, parseLocalHmm, rangesOverlap, zonedParts } from "./time";
import type {
  BookingReservation,
  BookingServiceDefinition,
  BookingStaffSchedule,
  BookingTimeRangeUtc,
} from "./types";

export type AvailabilitySlot = BookingTimeRangeUtc & {
  staffId: string;
  serviceId: string;
  remainingCapacity: number;
};

function activeReservations(
  reservations: readonly BookingReservation[],
  nowIso: string,
): BookingReservation[] {
  const now = Date.parse(nowIso);
  return reservations.filter((r) => {
    if (r.status === "cancelled" || r.status === "expired" || r.status === "rescheduled") {
      return false;
    }
    if (r.status === "hold" && r.holdExpiresAtIso && Date.parse(r.holdExpiresAtIso) <= now) {
      return false;
    }
    return true;
  });
}

export function listAvailabilitySlots(input: {
  service: BookingServiceDefinition;
  staff: BookingStaffSchedule;
  dayLocal: { year: number; month: number; day: number };
  existing: readonly BookingReservation[];
  nowIso: string;
  slotStepMinutes?: number;
}): AvailabilitySlot[] {
  if (input.service.tenantId !== input.staff.tenantId) return [];
  const step = input.slotStepMinutes ?? 15;
  const windows = input.staff.weeklyWindows;
  const sampleNoon = localWallToUtcIso({
    timeZone: input.staff.timezone,
    year: input.dayLocal.year,
    month: input.dayLocal.month,
    day: input.dayLocal.day,
    hour: 12,
    minute: 0,
  });
  const dow = zonedParts(sampleNoon, input.staff.timezone).dayOfWeek;
  const dayWindows = windows.filter((w) => w.dayOfWeek === dow);
  const active = activeReservations(input.existing, input.nowIso);
  const slots: AvailabilitySlot[] = [];

  for (const w of dayWindows) {
    const startParts = parseLocalHmm(w.startLocal);
    const endParts = parseLocalHmm(w.endLocal);
    if (!startParts || !endParts) continue;

    let cursor = localWallToUtcIso({
      timeZone: input.staff.timezone,
      year: input.dayLocal.year,
      month: input.dayLocal.month,
      day: input.dayLocal.day,
      hour: startParts.hour,
      minute: startParts.minute,
    });
    const windowEnd = localWallToUtcIso({
      timeZone: input.staff.timezone,
      year: input.dayLocal.year,
      month: input.dayLocal.month,
      day: input.dayLocal.day,
      hour: endParts.hour,
      minute: endParts.minute,
    });

    while (Date.parse(cursor) + input.service.durationMinutes * 60_000 <= Date.parse(windowEnd)) {
      const bufferedStart = addMinutesIso(cursor, -input.service.bufferBeforeMinutes);
      const end = addMinutesIso(cursor, input.service.durationMinutes);
      const bufferedEnd = addMinutesIso(end, input.service.bufferAfterMinutes);

      const closed = input.staff.closures.some((c) =>
        rangesOverlap(bufferedStart, bufferedEnd, c.startUtcIso, c.endUtcIso),
      );
      if (!closed) {
        const overlapping = active.filter(
          (r) =>
            r.staffId === input.staff.staffId &&
            rangesOverlap(bufferedStart, bufferedEnd, r.range.startUtcIso, r.range.endUtcIso),
        );
        const used = overlapping.length;
        const remaining = Math.max(0, input.service.capacity - used);
        if (remaining > 0) {
          slots.push({
            startUtcIso: cursor,
            endUtcIso: end,
            staffId: input.staff.staffId,
            serviceId: input.service.serviceId,
            remainingCapacity: remaining,
          });
        }
      }
      cursor = addMinutesIso(cursor, step);
    }
  }
  return slots;
}
