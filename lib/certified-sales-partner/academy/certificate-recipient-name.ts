/**
 * Resolve the certificate recipient display name from verified person identity.
 *
 * Root cause (owner evidence svein@bedriftsystem.no): PDF/download used
 * `csp_partner_profiles.display_name` ("Svein CSP E2E" fixture-style seller label)
 * while the APP profile shows "Svein Thorbjørnsen". Certificates must prefer the
 * verified person name; partner display_name is a fallback only when no better
 * identity exists and it does not look like a test fixture.
 *
 * No historical Core rewrite — issuance snapshots name at download/submit time
 * from live identity sources. Core certification rows do not store the printed name.
 */

const FIXTURE_NAME_RE =
  /\b(csp\s*e2e|e2e\s*test|test\s*partner|preview\s*partner|fixture|dummy\s*user)\b/i;

export function looksLikeCertificateFixtureName(name: string): boolean {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (!trimmed) return true;
  return FIXTURE_NAME_RE.test(trimmed);
}

export function normalizeCertificatePersonName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.length > 120) return null;
  return trimmed;
}

/**
 * Preference order: verified profile/auth legal name → non-fixture partner display
 * → any remaining candidate. Returns null when nothing usable remains.
 */
export function resolveCertificateRecipientName(input: {
  partnerDisplayName?: string | null;
  profileFullName?: string | null;
  authFullName?: string | null;
  authName?: string | null;
}): string | null {
  const ranked = [
    normalizeCertificatePersonName(input.profileFullName),
    normalizeCertificatePersonName(input.authFullName),
    normalizeCertificatePersonName(input.authName),
    normalizeCertificatePersonName(input.partnerDisplayName),
  ].filter((v): v is string => Boolean(v));

  if (ranked.length === 0) return null;

  const preferred = ranked.find((name) => !looksLikeCertificateFixtureName(name));
  return preferred ?? ranked[0] ?? null;
}
