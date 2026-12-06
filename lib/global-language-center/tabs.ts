export const LANGUAGE_CENTER_TABS = [
  "languages",
  "governance",
  "translations",
  "markets_seo",
  "history",
] as const;

export type LanguageCenterTabId = (typeof LANGUAGE_CENTER_TABS)[number];

export function parseLanguageCenterTab(
  value: string | null | undefined,
): LanguageCenterTabId {
  if (value && (LANGUAGE_CENTER_TABS as readonly string[]).includes(value)) {
    return value as LanguageCenterTabId;
  }
  return "languages";
}

export const LANGUAGE_CENTER_TAB_ICONS = {
  languages: "nav.language",
  governance: "nav.security",
  translations: "nav.language",
  markets_seo: "nav.website",
  history: "nav.history",
} as const;
