/**
 * Direct-message planes. Never mix CSP/Aipify Growth with tenant commercial
 * or APP support tickets. Same person may hold multiple memberships — history
 * stays plane-scoped.
 */

export const DIRECT_MESSAGE_PLANES = [
  "csp_aipify",
  "tenant_commercial",
  "app_support",
] as const;

export type DirectMessagePlane = (typeof DIRECT_MESSAGE_PLANES)[number];

export function parseDirectMessagePlane(raw: unknown): DirectMessagePlane | null {
  if (typeof raw !== "string") return null;
  return (DIRECT_MESSAGE_PLANES as readonly string[]).includes(raw)
    ? (raw as DirectMessagePlane)
    : null;
}

export function assertSameDirectMessagePlane(
  a: DirectMessagePlane,
  b: DirectMessagePlane,
): { ok: true } | { ok: false; error: "cross_plane_forbidden" } {
  if (a !== b) return { ok: false, error: "cross_plane_forbidden" };
  return { ok: true };
}
