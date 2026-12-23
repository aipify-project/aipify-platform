/**
 * LOCAL_MOCK visual matrix — deterministic CSS projection evidence for all 10 themes.
 * Not AUTH_UI_E2E. Not browser screenshots. Marks LOCAL_MOCK explicitly.
 */
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DESIGN_STUDIO_THEME_IDS } from "./themes";
import { isSeasonalThemeAutoPublishAllowed } from "./themes";
import { themeDifferenceMatrix } from "./theme-core-contract-v1";
import { projectThemeIdToCss } from "./theme-token-css-v1";

assert.equal(isSeasonalThemeAutoPublishAllowed(), false);

const projections = DESIGN_STUDIO_THEME_IDS.map((id) => {
  const css = projectThemeIdToCss(id);
  assert.ok(css, `missing projection ${id}`);
  assert.equal(css!.reducedMotionSafe, true);
  return {
    themeId: id,
    surface: css!.cssVars["--kompis-theme-surface"],
    accent: css!.cssVars["--kompis-theme-accent"],
    bubbleRadius: css!.cssVars["--kompis-theme-bubble-radius"],
    launcherRadius: css!.cssVars["--kompis-theme-launcher-radius"],
    shadow: css!.cssVars["--kompis-theme-shadow"],
    font: css!.cssVars["--kompis-theme-font"],
    decoration: css!.decorationHint,
    textOnDark: css!.textOnDark,
    headerBackground: String(css!.headerStyle.background ?? css!.headerStyle.backgroundColor ?? ""),
    panelBackground: String(css!.panelStyle.backgroundColor ?? ""),
  };
});

assert.equal(projections.length, 10);

// Pairwise: every theme differs from every other on at least one visual axis.
for (let i = 0; i < projections.length; i += 1) {
  for (let j = i + 1; j < projections.length; j += 1) {
    const a = projections[i]!;
    const b = projections[j]!;
    const differs =
      a.surface !== b.surface ||
      a.accent !== b.accent ||
      a.bubbleRadius !== b.bubbleRadius ||
      a.launcherRadius !== b.launcherRadius ||
      a.shadow !== b.shadow ||
      a.font !== b.font ||
      a.decoration !== b.decoration ||
      a.headerBackground !== b.headerBackground ||
      a.panelBackground !== b.panelBackground;
    assert.ok(differs, `themes not differentiated: ${a.themeId} vs ${b.themeId}`);
  }
}

const matrix = themeDifferenceMatrix();
assert.ok(matrix.length >= 9);

const outDir = join(process.cwd(), "docs/platform/local-mocks");
mkdirSync(outDir, { recursive: true });

const snapshotPath = join(outDir, "design_pack_theme_visual_matrix_v13.LOCAL_MOCK.json");
writeFileSync(
  snapshotPath,
  `${JSON.stringify(
    {
      kind: "LOCAL_MOCK",
      notAuthUiE2E: true,
      notBrowserScreenshot: true,
      contractVersion: "theme_core_v1",
      seasonalAutoPublish: false,
      projections,
    },
    null,
    2,
  )}\n`,
);

const htmlPath = join(outDir, "design_pack_theme_visual_matrix_v13.LOCAL_MOCK.html");
const cards = projections
  .map((p) => {
    const css = projectThemeIdToCss(p.themeId)!;
    return `<article data-theme="${p.themeId}" style="background:${p.panelBackground};color:${
      p.textOnDark ? "#F8FAFC" : "#0F172A"
    };border-radius:12px;padding:12px;font-family:${p.font};box-shadow:${p.shadow}">
  <header style="background:${p.headerBackground};color:#fff;padding:10px;border-radius:8px;margin-bottom:10px">${p.themeId}</header>
  <div style="display:flex;flex-direction:column;gap:8px">
    <span style="align-self:flex-start;padding:8px 12px;background:${String(
      css.visitorBubbleStyle.backgroundColor,
    )};border-radius:${p.bubbleRadius}">Visitor</span>
    <span style="align-self:flex-end;padding:8px 12px;background:${String(
      css.replyBubbleStyle.backgroundColor,
    )};color:#fff;border-radius:${p.bubbleRadius}">Aipify</span>
  </div>
  <button type="button" style="margin-top:12px;width:48px;height:48px;border:0;${Object.entries(
    css.launcherStyle,
  )
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v}`)
    .join(";")}">·</button>
  <p style="font-size:11px;opacity:.7">LOCAL_MOCK · reducedMotionSafe</p>
</article>`;
  })
  .join("\n");

writeFileSync(
  htmlPath,
  `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Design Pack theme matrix LOCAL_MOCK V13</title>
<style>body{margin:0;padding:24px;background:#F7F6F3;font:14px/1.4 system-ui}h1{font-size:18px}grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}</style>
</head><body>
<p><strong>LOCAL_MOCK</strong> — not AUTH_UI_E2E · not Production · shared projectThemeTokensToCss</p>
<h1>Theme visual matrix (10)</h1>
<grid>${cards}</grid>
</body></html>\n`,
);

console.log("theme-visual-matrix-v13.test.ts: ok");
console.log(`LOCAL_MOCK snapshot: ${snapshotPath}`);
console.log(`LOCAL_MOCK html: ${htmlPath}`);
