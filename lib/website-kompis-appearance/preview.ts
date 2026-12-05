/**
 * Local APP preview model — same schema as Core settings draft.
 * Never claims public-widget runtime parity until a published snapshot exists.
 */

import {
  WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS,
  WEBSITE_KOMPIS_APPEARANCE_LIMITS,
  type WebsiteKompisAppearanceAccentToken,
  type WebsiteKompisAppearanceSettings,
} from "./types";
import { validateWebsiteKompisAppearanceDraft } from "./fail-closed";

export type WebsiteKompisAppearancePreview = {
  schemaVersion: "v1_candidate";
  accentToken: WebsiteKompisAppearanceAccentToken;
  welcomeMessage: string | null;
  showBranding: boolean;
  /**
   * True after YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1 when APP/public
   * share projectThemeTokensToCss via published theme DTO (still no draft leak).
   */
  bindsPublicWidgetRuntime: boolean;
  publicChainMutation: false;
};

export function defaultWebsiteKompisAppearancePreview(): WebsiteKompisAppearancePreview {
  return {
    schemaVersion: "v1_candidate",
    accentToken: WEBSITE_KOMPIS_APPEARANCE_ACCENT_TOKENS[0],
    welcomeMessage: null,
    showBranding: true,
    bindsPublicWidgetRuntime: false,
    publicChainMutation: false,
  };
}

export function buildWebsiteKompisAppearancePreview(input: {
  accentToken: string;
  welcomeMessage: string | null | undefined;
  showBranding: boolean;
}):
  | { ok: true; preview: WebsiteKompisAppearancePreview }
  | { ok: false; messageKey: string } {
  const valid = validateWebsiteKompisAppearanceDraft(input);
  if (!valid.ok) return valid;
  return {
    ok: true,
    preview: {
      schemaVersion: "v1_candidate",
      accentToken: input.accentToken as WebsiteKompisAppearanceAccentToken,
      welcomeMessage: input.welcomeMessage ?? null,
      showBranding: input.showBranding,
      bindsPublicWidgetRuntime: false,
      publicChainMutation: false,
    },
  };
}

export function previewFromSettings(
  settings: WebsiteKompisAppearanceSettings,
): WebsiteKompisAppearancePreview {
  return {
    schemaVersion: "v1_candidate",
    accentToken: settings.accentToken,
    welcomeMessage: settings.welcomeMessage,
    showBranding: settings.showBranding,
    bindsPublicWidgetRuntime: false,
    publicChainMutation: false,
  };
}

export const WEBSITE_KOMPIS_APPEARANCE_PREVIEW_LIMITS = WEBSITE_KOMPIS_APPEARANCE_LIMITS;
