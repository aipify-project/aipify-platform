import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  KOMPIS_ASSISTANT_ASSETS,
  KOMPIS_FLOATING_DOCK_CLASS,
  KOMPIS_FLOATING_PANEL_CLASS,
  KOMPIS_FLOATING_PANEL_EXPANDED_CLASS,
  KOMPIS_FLOATING_PANEL_FULLSCREEN_CLASS,
  KOMPIS_LAUNCHER_BUTTON_CLASS,
  kompisPanelClassForSize,
  nextKompisPanelSize,
} from "./presentation";

assert.equal(
  KOMPIS_ASSISTANT_ASSETS.mascot,
  "/website-kompis/dashboard/kompis_mascot_premium_v2.png",
);
assert.equal(
  KOMPIS_ASSISTANT_ASSETS.logoDark,
  "/website-kompis/design-v1/brand/aipify-logo-dark.png",
);
assert.match(KOMPIS_FLOATING_PANEL_CLASS, /rounded-\[24px\]/);
assert.match(KOMPIS_FLOATING_PANEL_CLASS, /w-\[min\(450px/);
assert.match(KOMPIS_FLOATING_PANEL_EXPANDED_CLASS, /w-\[min\(1280px/);
assert.match(KOMPIS_FLOATING_PANEL_FULLSCREEN_CLASS, /inset-\[max/);
assert.match(KOMPIS_FLOATING_DOCK_CLASS, /justify-center/);
assert.doesNotMatch(KOMPIS_FLOATING_PANEL_CLASS, /inset-y-0/);
assert.match(KOMPIS_LAUNCHER_BUTTON_CLASS, /rounded-full/);
assert.equal(kompisPanelClassForSize("compact"), KOMPIS_FLOATING_PANEL_CLASS);
assert.equal(kompisPanelClassForSize("expanded"), KOMPIS_FLOATING_PANEL_EXPANDED_CLASS);
assert.equal(kompisPanelClassForSize("fullscreen"), KOMPIS_FLOATING_PANEL_FULLSCREEN_CLASS);
assert.equal(nextKompisPanelSize("compact"), "expanded");
assert.equal(nextKompisPanelSize("expanded"), "fullscreen");
assert.equal(nextKompisPanelSize("fullscreen"), "compact");

const shell = readFileSync(
  join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAssistantShell.tsx"),
  "utf8",
);
assert.match(shell, /kompisPanelClassForSize/);
assert.match(shell, /KOMPIS_FLOATING_DOCK_CLASS/);
assert.match(shell, /KOMPIS_ASSISTANT_ASSETS\.mascot/);
assert.match(shell, /poweredByAipify/);
assert.match(shell, /data-aipify-kompis-floating-dock/);
assert.doesNotMatch(shell, /AipifyCompanionLauncherIcon/);
assert.doesNotMatch(shell, /bg-\[#7C3AED\].*startNewChat|startNewChat[\s\S]*bg-\[#7C3AED\]/);
assert.doesNotMatch(shell, /WebsiteKompisEmbedWidget|website-kompis-public-chain/);

const designCss = readFileSync(
  join(process.cwd(), "public/website-kompis/design-v1/aipify-kompis.css"),
  "utf8",
);
assert.match(designCss, /--ak-purple:#7430ef/);

console.log("presentation.test.ts: ok");
