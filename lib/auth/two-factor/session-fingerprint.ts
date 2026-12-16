import { createHash } from "crypto";

function decodeJwtPayload(accessToken: string): Record<string, unknown> | null {
  try {
    const parts = accessToken.split(".");
    if (parts.length < 2) return null;
    const payload = Buffer.from(parts[1], "base64url").toString("utf8");
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Stable across Supabase access-token refreshes within the same auth session.
 * Never hash the raw access token — refresh rotates it and breaks AAL2 marks
 * (Platform bounce back to /verify-2fa after a successful TOTP).
 */
export function deriveSessionFingerprint(accessToken: string): string {
  const payload = decodeJwtPayload(accessToken);
  const sessionId =
    asNonEmptyString(payload?.session_id) ?? asNonEmptyString(payload?.sid);

  if (sessionId) {
    return createHash("sha256").update(`session:${sessionId}`).digest("hex");
  }

  const sub = asNonEmptyString(payload?.sub);
  if (sub) {
    // Last-resort stable binding when session_id is absent from the JWT.
    return createHash("sha256").update(`sub:${sub}`).digest("hex");
  }

  return createHash("sha256").update(`token:${accessToken}`).digest("hex");
}
