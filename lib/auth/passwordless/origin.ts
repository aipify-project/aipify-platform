/**
 * Same-origin guard for passwordless auth mutations.
 * Accepts matching Origin, or same-host Referer when Origin is absent (some browsers).
 */

export function isTrustedPasswordlessMutation(request: Request): boolean {
  const url = new URL(request.url);
  const requestHost = url.host.toLowerCase();

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }

  // Non-browser clients without Origin/Referer are rejected for cookie-mutating auth.
  return false;
}

export function readClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp ? realIp.slice(0, 64) : null;
}
