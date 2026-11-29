/**
 * Honest announcement delivery states. Never invent rates or success %.
 * Unknown stays unknown until Core reports a measured event.
 */

export const ANNOUNCEMENT_DELIVERY_STATES = [
  "recorded",
  "delivered",
  "read",
  "unknown",
] as const;

export type AnnouncementDeliveryState = (typeof ANNOUNCEMENT_DELIVERY_STATES)[number];

export function parseAnnouncementDeliveryState(raw: unknown): AnnouncementDeliveryState {
  if (typeof raw !== "string") return "unknown";
  const value = raw.trim().toLowerCase();
  return (ANNOUNCEMENT_DELIVERY_STATES as readonly string[]).includes(value)
    ? (value as AnnouncementDeliveryState)
    : "unknown";
}

/** Recorded is persistence only — never treat as delivered or read. */
export function isAnnouncementDelivered(state: AnnouncementDeliveryState): boolean {
  return state === "delivered" || state === "read";
}
