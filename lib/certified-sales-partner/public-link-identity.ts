/**
 * Public CSP link identity. URL product and channel are not authorization.
 * Stored link product wins when Core has persisted it. Legacy rows with no stored
 * product keep the URL product only when that product is certified for the seller.
 */

export function normalizePublicCspProductKey(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
}

export function resolvePublicCspProductKey(input: {
  urlProductKey: string | null | undefined;
  storedProductKey: string | null | undefined;
  certifiedProductKeys: readonly string[];
}): string | null {
  const certified = new Set(
    input.certifiedProductKeys.map((key) => normalizePublicCspProductKey(key)).filter(Boolean),
  );
  const stored = normalizePublicCspProductKey(input.storedProductKey);
  if (stored) return certified.has(stored) ? stored : null;
  const url = normalizePublicCspProductKey(input.urlProductKey);
  if (!url || !certified.has(url)) return null;
  return url;
}

export function publicCspChannelFromStoredLink(storedChannel: string | null | undefined): string {
  const channel = String(storedChannel ?? "")
    .trim()
    .toLowerCase();
  return channel || "other";
}
