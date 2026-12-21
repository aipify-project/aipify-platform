import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";

/**
 * Keep a requested or session Email Studio locale.
 * Regional tags map to the matching customer locale. Unsupported tags fail closed.
 */
export function resolveEmailStudioWorkingLocale(
  requested: string | null | undefined,
  sessionLocale: string,
): string | null {
  const raw = (requested ?? "").trim();
  const source = raw || sessionLocale.trim();
  if (!source) return null;
  return matchCustomerActiveLocale(source);
}
