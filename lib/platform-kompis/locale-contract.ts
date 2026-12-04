/**
 * Agent 5 ↔ Agent 3 locale contract for Platform Kompis / FAQ localizations.
 *
 * Authoritative register = existing Aipify i18n locale foundation used by
 * Language Center / APP selectors / support copy — NOT a new SQL table.
 *
 * Sources:
 * - lib/i18n/config.ts → LOCALES (CORE + EXTENDED)
 * - lib/i18n/customer-active-locale-registry.ts → customer-active order/enablement
 *
 * SQL create_article must receive `locales` from the server using this helper.
 * Disabled languages must not be activated by FAQ migrations.
 */
import { LOCALES, type Locale } from "@/lib/i18n/config";
import {
  CUSTOMER_ACTIVE_LOCALE_ORDER,
  type CustomerActiveLocale,
} from "@/lib/i18n/customer-active-locale-registry";

export const PLATFORM_KOMPIS_LOCALE_CONTRACT = {
  ownerAgents: ["agent_5_kompis", "agent_3_communication_language"] as const,
  authoritativeModules: [
    "lib/i18n/config.ts",
    "lib/i18n/customer-active-locale-registry.ts",
  ] as const,
  competingSqlRegistryForbidden: true,
  serverSuppliesLocalesOnCreate: true,
} as const;

/** Enabled locales for new FAQ localization rows — active registry only. */
export function listAuthoritativeEnabledLocalesForFaq(): readonly Locale[] {
  const active = new Set<string>(CUSTOMER_ACTIVE_LOCALE_ORDER);
  return LOCALES.filter((locale) => active.has(locale));
}

export function assertLocaleAllowedForFaq(locale: string): locale is CustomerActiveLocale {
  return (CUSTOMER_ACTIVE_LOCALE_ORDER as readonly string[]).includes(locale);
}

/**
 * Soft BCP 47 format guard aligned with V3 final SQL check constraint.
 * Accepts 2–3 letter language, optional script, region, and variant subtags.
 * Enablement remains in TS registries — this only rejects malformed tags.
 */
export const BCP47_LOCALE_TAG_FORMAT =
  /^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$/i;

export function isBcp47LocaleTagFormat(locale: string): boolean {
  return BCP47_LOCALE_TAG_FORMAT.test(locale);
}
