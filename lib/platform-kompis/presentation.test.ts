import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  KOMPIS_ASSISTANT_ASSETS,
  KOMPIS_FLOATING_PANEL_CLASS,
  KOMPIS_LAUNCHER_BUTTON_CLASS,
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
assert.doesNotMatch(KOMPIS_FLOATING_PANEL_CLASS, /inset-y-0/);
assert.match(KOMPIS_LAUNCHER_BUTTON_CLASS, /rounded-full/);

const shell = readFileSync(
  join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAssistantShell.tsx"),
  "utf8",
);
assert.match(shell, /KOMPIS_FLOATING_PANEL_CLASS/);
assert.match(shell, /KOMPIS_ASSISTANT_ASSETS\.mascot/);
assert.match(shell, /poweredByAipify/);
assert.doesNotMatch(shell, /AipifyCompanionLauncherIcon/);
assert.doesNotMatch(shell, /bg-\[#7C3AED\].*startNewChat|startNewChat[\s\S]*bg-\[#7C3AED\]/);
assert.doesNotMatch(shell, /WebsiteKompisEmbedWidget|website-kompis-public-chain/);

const designCss = readFileSync(
  join(process.cwd(), "public/website-kompis/design-v1/aipify-kompis.css"),
  "utf8",
);
assert.match(designCss, /--ak-purple:#7430ef/);

console.log("presentation.test.ts: ok");
