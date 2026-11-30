/**
 * APP visitor-widget preview — representative chrome, no frozen public-chain import.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const previewSrc = readFileSync(
  join(root, "components/app/website-kompis/KompisVisitorWidgetAppPreview.tsx"),
  "utf8",
);
const appearanceEditor = readFileSync(
  join(root, "components/app/website-kompis/WebsiteKompisAppearanceEditor.tsx"),
  "utf8",
);
const designStudio = readFileSync(
  join(root, "components/app/website-kompis/KompisDesignStudioPanel.tsx"),
  "utf8",
);

assert.match(previewSrc, /data-kompis-widget-app-preview="v1"/);
assert.match(previewSrc, /AipifyCompanionLauncherIcon/);
assert.match(previewSrc, /Product of Aipify|productOfAipify/);
assert.doesNotMatch(previewSrc, /WebsiteKompisEmbedWidget|components\/embed\//);
assert.match(appearanceEditor, /KompisVisitorWidgetAppPreview/);
assert.doesNotMatch(appearanceEditor, /h-2 w-3\/4 rounded bg-slate-200/);
assert.match(designStudio, /KompisVisitorWidgetAppPreview/);
assert.match(designStudio, /appearanceAccentSwatch\(theme\.accentToken\)/);

const locales = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
for (const locale of locales) {
  const json = JSON.parse(
    readFileSync(join(root, `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  );
  const web = json.portalStructure.productHubs.web;
  assert.ok(String(web.appearancePreviewSampleQuestion).length > 8, locale);
  assert.ok(String(web.appearancePreviewSampleReply).length > 8, locale);
  assert.ok(String(web.appearancePreviewAppOnlyNote).length > 8, locale);
  if (locale === "no" || locale === "sv" || locale === "da") {
    assert.match(String(web.designStudioDescription), /Kompis Web/);
    assert.doesNotMatch(String(web.designStudioDescription), /Buddy Web/);
  }
}

console.log("widget-app-preview.contract.test.ts: ok");
