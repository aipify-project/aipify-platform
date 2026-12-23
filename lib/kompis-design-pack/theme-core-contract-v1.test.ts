import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  KOMPIS_THEME_CORE_CONTRACT_VERSION,
  KOMPIS_THEME_CORE_REGISTRY_V1,
  assertThemePersistAllowed,
  getThemeCoreEntry,
  mapLegacyAccentToThemeId,
  resolveThemeTokensForPersistence,
  themeDifferenceMatrix,
  themeFallbackAfterRevoke,
} from "./theme-core-contract-v1";
import { DESIGN_STUDIO_THEME_IDS } from "./themes";

assert.equal(KOMPIS_THEME_CORE_CONTRACT_VERSION, "theme_core_v1");
assert.equal(KOMPIS_THEME_CORE_REGISTRY_V1.length, DESIGN_STUDIO_THEME_IDS.length);

for (const id of DESIGN_STUDIO_THEME_IDS) {
  assert.ok(getThemeCoreEntry(id), id);
}

assert.equal(mapLegacyAccentToThemeId("companion_purple"), "aipify_classic");
assert.equal(mapLegacyAccentToThemeId("slate"), "nordic_light");
assert.equal(mapLegacyAccentToThemeId("soft_indigo"), "ocean_blue");

const legacy = resolveThemeTokensForPersistence({ accentToken: "slate" });
assert.equal(legacy.themeId, "nordic_light");
assert.equal(legacy.tier, "standard");
assert.notEqual(legacy.surface, getThemeCoreEntry("midnight_glass")!.surface);

const premiumDeny = assertThemePersistAllowed({
  themeId: "midnight_glass",
  selectedInstallId: "inst-a",
  entitledInstallIds: [],
  hasActiveKompisWeb: true,
});
assert.equal(premiumDeny.ok, false);

const premiumOk = assertThemePersistAllowed({
  themeId: "midnight_glass",
  selectedInstallId: "inst-a",
  entitledInstallIds: ["inst-a"],
  hasActiveKompisWeb: true,
});
assert.equal(premiumOk.ok, true);

const standardOk = assertThemePersistAllowed({
  themeId: "aipify_classic",
  selectedInstallId: "inst-b",
  entitledInstallIds: [],
  hasActiveKompisWeb: true,
});
assert.equal(standardOk.ok, true);

assert.equal(themeFallbackAfterRevoke("midnight_glass"), "nordic_light");
assert.equal(themeFallbackAfterRevoke("aipify_classic"), "aipify_classic");

const matrix = themeDifferenceMatrix();
assert.equal(matrix.length, 10);
assert.ok(matrix.every((row) => row.shippedToday === "accent_only_bridge"));
assert.ok(
  matrix.find((row) => row.themeId === "midnight_glass")!.contractDifferentiates.some((d) =>
    d.startsWith("header="),
  ),
);

const sql = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/website_kompis_appearance_theme_core_v1.sql"),
);
assert.match(sql.toString("utf8"), /theme_id/);
assert.match(sql.toString("utf8"), /APPLY_BLOCKED_UNTIL_OWNER_YES/);
assert.equal(
  createHash("sha256").update(sql).digest("hex"),
  "54efc53292d217277fe27ab0a709608461defee5fbeb76f2fc8204055ed339b2",
);

const rpcs = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/website_kompis_appearance_theme_core_v1_rpcs.sql"),
);
assert.match(rpcs.toString("utf8"), /p_theme_id/);
assert.match(rpcs.toString("utf8"), /premium_requires_design_pack/);
assert.match(rpcs.toString("utf8"), /_kompis_theme_core_v1_entry/);
assert.equal(
  createHash("sha256").update(rpcs).digest("hex"),
  "d0baade3e0a09db00585965c2d689bd9a019189253f56b687e15484775ec0920",
);

const orgCtx = readFileSync(
  join(
    process.cwd(),
    "docs/platform/sql-candidates/get_app_organization_context_subscriptions_safe_staging_v1.sql",
  ),
);
assert.match(orgCtx.toString("utf8"), /to_regclass\('public\.subscriptions'\)/);
assert.equal(
  createHash("sha256").update(orgCtx).digest("hex"),
  "58ae0aeefd769b4d8e3ac2a7ee8196d95cbdb8e2c0c5d1dd13c49451430b01d4",
);

console.log("theme-core-contract-v1.test.ts: ok");
