import assert from "node:assert/strict";
import test from "node:test";
import {
  KOMPIS_CENTER_DOCK_CLEARANCE,
  KOMPIS_DOCK_CLEARANCE_CSS_VAR,
  KOMPIS_RIGHT_LAUNCHER_DOCK_CLASS,
} from "./dock-placement";

test("dock clearance tokens are defined for centered composer", () => {
  assert.equal(KOMPIS_DOCK_CLEARANCE_CSS_VAR, "--aipify-kompis-dock-clearance");
  assert.match(KOMPIS_CENTER_DOCK_CLEARANCE, /rem/);
  assert.match(KOMPIS_RIGHT_LAUNCHER_DOCK_CLASS, /fixed/);
});
