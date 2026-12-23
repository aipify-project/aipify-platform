import assert from "node:assert/strict";
import {
  APPEARANCE_WIDGET_RUNTIME_CHAIN,
  PUBLIC_APPEARANCE_DTO_DEFAULTS,
  toPublicAppearanceDto,
  toPublicAppearanceThemeDto,
} from "./public-appearance-dto";
import {
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
} from "./activation-gate";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";


const dto = toPublicAppearanceDto({
  accentToken: "soft_indigo",
  welcomeMessage: "  Hei  ",
  showBranding: false,
  organization_id: "should-strip",
} as Record<string, unknown>);

assert.equal(dto.accentToken, "soft_indigo");
assert.equal(dto.welcomeMessage, "Hei");
assert.equal(dto.showBranding, false);
assert.equal(dto.visitorBound, false);
assert.equal("organization_id" in dto, false);

assert.deepEqual(
  toPublicAppearanceDto({ accentToken: "evil" }),
  { ...PUBLIC_APPEARANCE_DTO_DEFAULTS, accentToken: "companion_purple" },
);

assert.equal(APPEARANCE_WIDGET_RUNTIME_CHAIN.adapterReady, true);
assert.equal(APPEARANCE_WIDGET_RUNTIME_CHAIN.themeDtoReady, true);
assert.equal(APPEARANCE_WIDGET_RUNTIME_CHAIN.widgetOperative, true);
assert.equal(APPEARANCE_WIDGET_RUNTIME_CHAIN.publicVisitorWidgetReadsCoreSettings, true);

const themeDto = toPublicAppearanceThemeDto({
  themeId: "midnight_glass",
  accentToken: "companion_purple",
  welcomeMessage: "Premium",
  showBranding: true,
});
assert.equal(themeDto.schemaVersion, "public_appearance_theme_v1");
assert.equal(themeDto.themeId, "midnight_glass");
assert.equal(themeDto.themeTokens.surface, "canvas_dark");
assert.equal(themeDto.themeTokens.header, "glass_dark");
assert.equal(themeDto.visitorBound, false);

const legacyTheme = toPublicAppearanceThemeDto({ accentToken: "slate" });
assert.equal(legacyTheme.themeId, "nordic_light");
assert.equal(legacyTheme.themeTokens.reducedMotionSafe, true);

assert.equal(WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.productionSchemaApplied, true);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.productionGrantsApplied, true);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.productionWriterBlockedUntilOwnerYes, false);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);

console.log("public-appearance-dto.test.ts: ok");
