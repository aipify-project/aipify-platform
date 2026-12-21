import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";

const WELL_FORMED_LOCALE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/;

/**
 * Keep a requested or session Email Studio locale.
 * Regional tags map to the matching customer locale. Other well-formed
 * language tags stay as stored. Malformed values fail closed.
 */
export function resolveEmailStudioWorkingLocale(
  requested: string | null | undefined,
  sessionLocale: string,
): string | null {
  const raw = (requested ?? "").trim();
  const source = raw || sessionLocale.trim();
  if (!source) return null;
  const mapped = matchCustomerActiveLocale(source);
  if (mapped) return mapped;
  const wellFormed = source.toLowerCase().replace(/_/g, "-");
  return WELL_FORMED_LOCALE.test(wellFormed) ? wellFormed : null;
}
