/**
 * Appearance → runtime consumption map (Master V8).
 * Feature owner: CUSTOMER APP (settings) · public visitor widget remains frozen.
 *
 * Honest boundary:
 * - APP/Core theme settings (accent/welcome/branding) persist in Core after Staging activation.
 * - Visitor public-chain widget does NOT read these settings yet (freeze).
 * - Install chrome (icon/tone/welcome variant) uses Connection domain API — separate contract.
 */

import type { WebsiteKompisAppearanceSettings } from "./types";
import { previewFromSettings, type WebsiteKompisAppearancePreview } from "./preview";

export const WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION = {
  coreSettingsTable: "website_kompis_appearance_settings",
  appPreviewUsesSameSchema: true,
  publicVisitorWidgetReadsCoreSettings: false,
  publicChainMutationRequiredForVisitorBind: true,
  installChromePath: "/app/website-kompis/connection?section=domains",
  installChromeContract: "GET/PATCH /api/app/domains/website-kompis",
  freezeContract: "docs/integrations/website-kompis-public-chain-frozen-contract.md",
} as const;

export type AppearanceRuntimeBindStatus =
  | "app_preview_only"
  | "core_persisted_unbound"
  | "visitor_bound"; // future — requires freeze YES + published snapshot

export function resolveAppearanceRuntimeBindStatus(input: {
  settingsPersisted: boolean;
}): AppearanceRuntimeBindStatus {
  if (!WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.publicVisitorWidgetReadsCoreSettings) {
    return input.settingsPersisted ? "core_persisted_unbound" : "app_preview_only";
  }
  return "visitor_bound";
}

/** APP preview projection — never claims visitor widget parity while unbound. */
export function projectAppearanceForAppPreview(
  settings: WebsiteKompisAppearanceSettings | null,
): WebsiteKompisAppearancePreview & { bindStatus: AppearanceRuntimeBindStatus } {
  const preview = settings
    ? previewFromSettings(settings)
    : {
        schemaVersion: "v1_candidate" as const,
        accentToken: "companion_purple" as const,
        welcomeMessage: null,
        showBranding: true,
        bindsPublicWidgetRuntime: false as const,
        publicChainMutation: false as const,
      };
  return {
    ...preview,
    bindsPublicWidgetRuntime: false,
    publicChainMutation: false,
    bindStatus: resolveAppearanceRuntimeBindStatus({
      settingsPersisted: Boolean(settings?.updatedAt),
    }),
  };
}

/** Exact freeze-touch package if visitor binding is ever approved (not executed in V8). */
export const APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET = {
  requiresNamedApproval: "Website Kompis Public Chain",
  effect: "Allow published appearance snapshot read in visitor widget runtime",
  forbiddenWithoutYes: [
    "Edit protectedRuntimeFiles in website-kompis-public-chain-frozen-manifest.json",
    "Change widget loader/lifecycle, answer policy, or frozen hash files",
  ],
  dependencies: [
    "Production appearance schema + grants applied",
    "Published snapshot pipeline (not authored)",
    "Separate Production writer activation",
  ],
} as const;
