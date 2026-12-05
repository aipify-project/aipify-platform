/**
 * Authoritative dynamic locale registry for Language Center / SEO / email / Support.
 *
 * Bootstrap source of truth remains:
 * - lib/i18n/config.ts (LOCALES)
 * - lib/i18n/customer-active-locale-registry.ts
 * - lib/i18n/public-locales.ts
 *
 * Metadata extras allow future locales without editing every consumer switch.
 * Competing SQL locale registries remain forbidden.
 */

import {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  LOCALES,
  type Locale,
} from "@/lib/i18n/config";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";
import {
  LOCALE_FLAGS,
  PUBLIC_FOOTER_ENABLED_LOCALES,
  PUBLIC_FOOTER_FLAG_FILES,
  PUBLIC_FOOTER_LOCALE_ORDER,
} from "@/lib/i18n/public-locales";
import { resolveCompanionProductName } from "./companion-naming";
import { toNativeUppercaseName } from "./native-display";
import type { LanguageLifecycleStatus, LocaleRegistryRow, TextDirection } from "./types";

export type MetadataLocaleInput = {
  id: string;
  bcp47?: string;
  displayName: string;
  nativeName?: string;
  direction?: TextDirection;
  fallbackLocaleId?: string;
  status?: LanguageLifecycleStatus;
  customerActive?: boolean;
  publicEnabled?: boolean;
  flagSrc?: string | null;
  flagEmoji?: string | null;
  sortOrder?: number;
};

export type LocaleRegistryOptions = {
  /** Future / draft locales supplied by Platform metadata (not hardcoded in consumers). */
  metadataLocales?: MetadataLocaleInput[];
  /** Override lifecycle for bootstrap ids without removing them from LOCALES. */
  statusOverrides?: Record<string, LanguageLifecycleStatus>;
};

const BCP47_BY_LOCALE: Record<Locale, string> = {
  en: "en-US",
  no: "nb-NO",
  sv: "sv-SE",
  da: "da-DK",
  pl: "pl-PL",
  uk: "uk-UA",
  es: "es-ES",
};

const NATIVE_NAMES: Record<Locale, string> = {
  en: "English",
  no: "Norsk",
  sv: "Svenska",
  da: "Dansk",
  pl: "Polski",
  uk: "Українська",
  es: "Español",
};

function sortIndexForLocale(id: string): number {
  const publicOrder = (PUBLIC_FOOTER_LOCALE_ORDER as readonly string[]).indexOf(id);
  if (publicOrder >= 0) return publicOrder;
  const customerOrder = (CUSTOMER_ACTIVE_LOCALE_ORDER as readonly string[]).indexOf(id);
  if (customerOrder >= 0) return 100 + customerOrder;
  return 500;
}

function bootstrapRow(
  locale: Locale,
  statusOverrides?: Record<string, LanguageLifecycleStatus>,
): LocaleRegistryRow {
  const nativeName = NATIVE_NAMES[locale];
  const status = statusOverrides?.[locale] ?? "published";
  return {
    id: locale,
    bcp47: BCP47_BY_LOCALE[locale],
    displayName: LOCALE_LABELS[locale],
    nativeName,
    nativeNameUppercase: toNativeUppercaseName(nativeName, BCP47_BY_LOCALE[locale]),
    direction: "ltr",
    fallbackLocaleId: DEFAULT_LOCALE,
    status,
    customerActive: (CUSTOMER_ACTIVE_LOCALE_ORDER as readonly string[]).includes(locale),
    publicEnabled: (PUBLIC_FOOTER_ENABLED_LOCALES as readonly string[]).includes(locale),
    companionProductName: resolveCompanionProductName(locale),
    flagSrc: PUBLIC_FOOTER_FLAG_FILES[locale as keyof typeof PUBLIC_FOOTER_FLAG_FILES] ?? null,
    flagEmoji: LOCALE_FLAGS[locale as keyof typeof LOCALE_FLAGS] ?? null,
    source: "bootstrap",
    sortOrder: sortIndexForLocale(locale),
  };
}

function metadataRow(input: MetadataLocaleInput): LocaleRegistryRow {
  const id = input.id.trim().toLowerCase();
  const nativeName = (input.nativeName ?? input.displayName).trim();
  const bcp47 = (input.bcp47 ?? id).trim();
  return {
    id,
    bcp47,
    displayName: input.displayName.trim(),
    nativeName,
    nativeNameUppercase: toNativeUppercaseName(nativeName, bcp47),
    direction: input.direction ?? "ltr",
    fallbackLocaleId: input.fallbackLocaleId ?? DEFAULT_LOCALE,
    status: input.status ?? "draft",
    customerActive: input.customerActive ?? false,
    publicEnabled: input.publicEnabled ?? false,
    companionProductName: resolveCompanionProductName(id),
    flagSrc: input.flagSrc ?? null,
    flagEmoji: input.flagEmoji ?? null,
    source: "metadata",
    sortOrder: input.sortOrder ?? 900,
  };
}

/**
 * Dynamic locale catalog. Runtime consumers must call this (or list* helpers)
 * instead of hardcoding seven language switches.
 */
export function getGlobalLocaleDefinitions(
  options: LocaleRegistryOptions = {},
): LocaleRegistryRow[] {
  const rows = LOCALES.map((locale) => bootstrapRow(locale, options.statusOverrides));
  const known = new Set(rows.map((row) => row.id));

  for (const extra of options.metadataLocales ?? []) {
    const id = extra.id.trim().toLowerCase();
    if (!id || known.has(id)) continue;
    known.add(id);
    rows.push(metadataRow(extra));
  }

  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

export function listPublishedGlobalLocales(
  options?: LocaleRegistryOptions,
): LocaleRegistryRow[] {
  return getGlobalLocaleDefinitions(options).filter((row) => row.status === "published");
}

export function listCustomerActiveGlobalLocales(
  options?: LocaleRegistryOptions,
): LocaleRegistryRow[] {
  return getGlobalLocaleDefinitions(options).filter(
    (row) => row.customerActive && row.status === "published",
  );
}

export function listPublicEnabledGlobalLocales(
  options?: LocaleRegistryOptions,
): LocaleRegistryRow[] {
  return getGlobalLocaleDefinitions(options).filter(
    (row) => row.publicEnabled && row.status === "published",
  );
}

export function resolveGlobalLocaleDefinition(
  localeId: string | null | undefined,
  options?: LocaleRegistryOptions,
): LocaleRegistryRow | null {
  if (!localeId) return null;
  const key = localeId.toLowerCase().split("-")[0] ?? "";
  return getGlobalLocaleDefinitions(options).find((row) => row.id === key) ?? null;
}

export function assertNoHardcodedLocaleSwitch(source: string): boolean {
  // Soft guard for contract tests — detects closed seven-language array literals.
  return !/\["no",\s*"en",\s*"sv",\s*"da",\s*"pl",\s*"uk",\s*"es"\]/.test(source);
}
