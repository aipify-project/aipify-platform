/**
 * Accent token presentation — technical IDs stay internal; UI uses localized labels.
 * Feature owner: CUSTOMER APP. Does not mutate public-chain runtime.
 */

import {
  WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS,
  type WebsiteKompisAppearanceAccentToken,
} from "./types";

/** Preview swatches only — never injected as arbitrary CSS into the visitor widget. */
export const WEBSITE_KOMPIS_APPEARANCE_ACCENT_SWATCH: Record<
  WebsiteKompisAppearanceAccentToken,
  string
> = {
  companion_purple: "#7C3AED",
  soft_indigo: "#6366F1",
  slate: "#475569",
};

/** i18n leaf under customerApp.portalStructure.productHubs.web.* */
export const WEBSITE_KOMPIS_APPEARANCE_ACCENT_LABEL_KEYS: Record<
  WebsiteKompisAppearanceAccentToken,
  string
> = {
  companion_purple: "appearanceAccentPurple",
  soft_indigo: "appearanceAccentSoftIndigo",
  slate: "appearanceAccentSlate",
};

export function isAppearanceAccentToken(
  value: string,
): value is WebsiteKompisAppearanceAccentToken {
  return (WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS as readonly string[]).includes(value);
}

export function appearanceAccentSwatch(
  token: WebsiteKompisAppearanceAccentToken,
): string {
  return WEBSITE_KOMPIS_APPEARANCE_ACCENT_SWATCH[token];
}

export function appearanceAccentLabelKey(
  token: WebsiteKompisAppearanceAccentToken,
): string {
  return WEBSITE_KOMPIS_APPEARANCE_ACCENT_LABEL_KEYS[token];
}
