const HOSTNAME =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

export type ExtraWebsiteUrlCheck =
  | { ok: true; hostname: string }
  | { ok: false; reason: "empty" | "invalid" | "duplicate" };

function normalizeHostname(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withScheme).hostname.replace(/^www\./, "");
    if (!HOSTNAME.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

export function validateExtraWebsiteUrl(
  raw: string,
  existingHostnames: string[],
  siblingRaw: string[],
): ExtraWebsiteUrlCheck {
  const hostname = normalizeHostname(raw);
  if (!raw.trim()) return { ok: false, reason: "empty" };
  if (!hostname) return { ok: false, reason: "invalid" };
  const existing = new Set(
    existingHostnames.map((value) => normalizeHostname(value)).filter((value): value is string => Boolean(value)),
  );
  if (existing.has(hostname)) return { ok: false, reason: "duplicate" };
  const siblings = siblingRaw
    .map((value) => normalizeHostname(value))
    .filter((value): value is string => Boolean(value));
  if (siblings.filter((value) => value === hostname).length > 1) {
    return { ok: false, reason: "duplicate" };
  }
  return { ok: true, hostname };
}
