import assert from "node:assert/strict";
import { DESIGN_STUDIO_THEME_IDS } from "./themes";
import {
  KOMPIS_THEME_TOKEN_CSS_AGENT2_HANDOFF,
  projectAppearancePreviewToCss,
  projectThemeIdToCss,
} from "./theme-token-css-v1";

assert.equal(KOMPIS_THEME_TOKEN_CSS_AGENT2_HANDOFF.contractVersion, "theme_core_v1");

for (const id of DESIGN_STUDIO_THEME_IDS) {
  const css = projectThemeIdToCss(id);
  assert.ok(css, id);
  assert.equal(css!.themeId, id);
  assert.equal(css!.reducedMotionSafe, true);
  assert.ok(css!.cssVars["--kompis-theme-accent"]);
  assert.ok(css!.cssVars["--kompis-theme-surface"]);
  assert.ok(css!.panelStyle.backgroundColor);
  assert.ok(css!.headerStyle.background || css!.headerStyle.backgroundColor);
}

const classic = projectThemeIdToCss("aipify_classic")!;
const midnight = projectThemeIdToCss("midnight_glass")!;
assert.notEqual(classic.panelStyle.backgroundColor, midnight.panelStyle.backgroundColor);
assert.notEqual(classic.cssVars["--kompis-theme-bubble-radius"], midnight.cssVars["--kompis-theme-bubble-radius"]);
assert.equal(midnight.textOnDark, true);

const legacy = projectAppearancePreviewToCss({ accentToken: "slate" });
assert.equal(legacy.themeId, "nordic_light");

assert.equal(projectThemeIdToCss("not_real"), null);

console.log("theme-token-css-v1.test.ts: ok");
