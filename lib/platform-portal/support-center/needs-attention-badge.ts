/**
 * Pure helpers for the Platform sidebar "needs attention" support badge.
 *
 * Fail-closed: any failure, malformed payload or missing field yields `null`
 * (unknown) — a count is never invented, and a proven 0 is never shown as a badge.
 *
 * The counts API (`/api/platform-portal/support-requests/counts`) exposes
 * `waiting` only (it does not split `waiting_for_aipify` from other waiting
 * states yet), so `waiting` is used as the needs-attention signal until the
 * counts RPC adds a dedicated field.
 */

export const SUPPORT_NEEDS_ATTENTION_COUNTS_API_PATH =
  "/api/platform-portal/support-requests/counts" as const;

export function parseSupportNeedsAttentionCount(
  httpOk: boolean,
  body: unknown,
): number | null {
  if (!httpOk) return null;
  if (!body || typeof body !== "object") return null;
  const payload = body as { ok?: unknown; counts?: unknown };
  if (payload.ok !== true) return null;
  const counts = payload.counts;
  if (!counts || typeof counts !== "object") return null;
  const record = counts as Record<string, unknown>;
  // Prefer dedicated Core fields; never invent 0 from a missing key.
  const raw = record.needs_attention ?? record.waiting_for_aipify ?? record.waiting;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return null;
  return Math.floor(raw);
}

/** Badge is visible only for a proven positive count. */
export function supportNeedsAttentionBadgeText(count: number | null): string | null {
  if (count === null || count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}
