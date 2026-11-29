/**
 * Allowlisted public appearance DTO — outside Website Kompis Public Chain freeze.
 * Feature owner: CUSTOMER APP (adapter) · visitor bind remains freeze-gated.
 *
 * Adapter READY ≠ widget OPERATIVE. Frozen loader/widget files are not mutated here.
 */

import type { WebsiteKompisAppearanceAccentToken } from "./types";
import { WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION } from "./runtime-consumption";

export type PublicAppearanceDtoV1 = {
  schemaVersion: "public_appearance_v1";
  accentToken: WebsiteKompisAppearanceAccentToken;
  welcomeMessage: string | null;
  showBranding: boolean;
  /** Always false until freeze YES + published snapshot bind. */
  visitorBound: false;
};

export const PUBLIC_APPEARANCE_DTO_DEFAULTS: PublicAppearanceDtoV1 = {
  schemaVersion: "public_appearance_v1",
  accentToken: "companion_purple",
  welcomeMessage: null,
  showBranding: true,
  visitorBound: false,
};

const ACCENTS = new Set<WebsiteKompisAppearanceAccentToken>([
  "companion_purple",
  "soft_indigo",
  "slate",
]);

/**
 * Project Core/APP settings into a public-safe allowlist.
 * Strips organization_id, updated_by, and any non-allowlisted fields.
 */
export function toPublicAppearanceDto(input: {
  accentToken?: unknown;
  welcomeMessage?: unknown;
  showBranding?: unknown;
}): PublicAppearanceDtoV1 {
  const accent =
    typeof input.accentToken === "string" &&
    ACCENTS.has(input.accentToken as WebsiteKompisAppearanceAccentToken)
      ? (input.accentToken as WebsiteKompisAppearanceAccentToken)
      : PUBLIC_APPEARANCE_DTO_DEFAULTS.accentToken;

  const welcome =
    typeof input.welcomeMessage === "string" && input.welcomeMessage.trim().length > 0
      ? input.welcomeMessage.trim().slice(0, 160)
      : null;

  const showBranding =
    typeof input.showBranding === "boolean"
      ? input.showBranding
      : PUBLIC_APPEARANCE_DTO_DEFAULTS.showBranding;

  return {
    schemaVersion: "public_appearance_v1",
    accentToken: accent,
    welcomeMessage: welcome,
    showBranding,
    visitorBound: false,
  };
}

export const APPEARANCE_WIDGET_RUNTIME_CHAIN = {
  steps: [
    "APP/Core settings row (website_kompis_appearance_settings)",
    "Allowlisted PublicAppearanceDtoV1 (this module)",
    "Published snapshot SQL candidate (APPLY_BLOCKED_UNTIL_OWNER_YES)",
    "Visitor widget bind (requires Website Kompis Public Chain YES)",
  ],
  publicVisitorWidgetReadsCoreSettings:
    WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.publicVisitorWidgetReadsCoreSettings,
  adapterReady: true,
  publishedSnapshotCandidateReady: true,
  widgetOperative: false,
  cacheInvalidation: "none_until_published_snapshot",
  privateFieldsForbidden: ["organization_id", "updated_by", "updated_at", "idempotency_key"],
} as const;
