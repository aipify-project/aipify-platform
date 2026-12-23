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
  /** After YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1 — published theme DTO only. */
  publicVisitorWidgetReadsCoreSettings: true,
  publicChainMutationRequiredForVisitorBind: false,
  publicAppearanceApiPath: "/api/embed/website-kompis/appearance",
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
  return input.settingsPersisted ? "visitor_bound" : "app_preview_only";
}

/** APP preview projection — shared theme mapping with public widget after theme-runtime YES. */
export function projectAppearanceForAppPreview(
  settings: WebsiteKompisAppearanceSettings | null,
): WebsiteKompisAppearancePreview & { bindStatus: AppearanceRuntimeBindStatus } {
  const canBind =
    WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.publicVisitorWidgetReadsCoreSettings;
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
    bindsPublicWidgetRuntime: canBind,
    publicChainMutation: false,
    bindStatus: resolveAppearanceRuntimeBindStatus({
      settingsPersisted: Boolean(settings?.updatedAt),
    }),
  };
}

/** Exact freeze-touch package if visitor binding is ever approved (not executed). */
export const APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET = {
  requiresNamedApproval: "Website Kompis Public Chain",
  openYesId: "YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1",
  effect:
    "Consume server-validated public_appearance_theme_v1 (theme_id + allowlisted tokens) in visitor widget per installation",
  forbiddenWithoutYes: [
    "Edit protectedRuntimeFiles in website-kompis-public-chain-frozen-manifest.json",
    "Change widget loader/lifecycle, answer policy, or frozen hash files",
  ],
  scopedTouchCandidates: [
    "components/embed/WebsiteKompisEmbedWidget.tsx",
    "public/embed/website-kompis.js",
  ],
  outsideFreezeReady: [
    "lib/website-kompis-appearance/public-appearance-dto.ts (PublicAppearanceThemeDtoV1)",
    "lib/kompis-design-pack/theme-core-contract-v1.ts",
    "Staging get_public_website_kompis_appearance_published (theme_core RPCs)",
  ],
  dependencies: [
    "Staging theme_core schema + RPCs (applied)",
    "Production appearance_per_site → theme_core → RPCs → site writer",
    "Agent 2 shared token mapping / APP preview parity",
  ],
} as const;
