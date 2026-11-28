/** Online = last heartbeat within this TTL (documented freshness window). */
export const PLATFORM_LIVE_PRESENCE_TTL_SECONDS = 300;

/** Client should heartbeat at most this often (rate limit / storage minimize). */
export const PLATFORM_LIVE_PRESENCE_HEARTBEAT_MIN_INTERVAL_MS = 60_000;

export const PLATFORM_LIVE_PRESENCE_PORTALS = [
  "app_customer",
  "seller",
  "platform_admin",
] as const;

export type PlatformLivePresencePortal = (typeof PLATFORM_LIVE_PRESENCE_PORTALS)[number];

export const PLATFORM_LIVE_PRESENCE_SNAPSHOT_RPC =
  "get_platform_admin_live_status_presence_snapshot";

export const PLATFORM_LIVE_PRESENCE_HEARTBEAT_RPC =
  "upsert_platform_live_presence_heartbeat";

export const PLATFORM_LIVE_PRESENCE_HEARTBEAT_API_PATH =
  "/api/live-presence/heartbeat";

/**
 * APP/SALE shell heartbeats are not Production-activated until a separate owner YES.
 * While false, top-bar online metrics stay not_measured even if the snapshot RPC
 * returns 0 — empty tables must not look like a live “nobody online” reading.
 */
export const PLATFORM_LIVE_PRESENCE_WRITERS_ACTIVATED = false;
