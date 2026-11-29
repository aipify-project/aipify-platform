import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS,
  LEGACY_SKILLS_MARKETPLACE_NAV_VISIBLE,
  buildLegacySkillRegistryInventory,
  isLegacySkillsMarketplaceNavId,
  shouldShowLegacySkillsMarketplaceNav,
} from "./legacy-skills-marketplace";

assert.equal(LEGACY_SKILLS_MARKETPLACE_NAV_VISIBLE, false);
assert.equal(shouldShowLegacySkillsMarketplaceNav(), false);
assert.equal(isLegacySkillsMarketplaceNavId("marketplace"), true);
assert.equal(isLegacySkillsMarketplaceNavId("skills"), true);
assert.equal(isLegacySkillsMarketplaceNavId("payments"), false);

const inventory = buildLegacySkillRegistryInventory();
assert.ok(inventory.length >= 50, `expected full registry inventory, got ${inventory.length}`);
assert.ok(inventory.some((row) => row.id === "action-engine" && row.recommendation === "keep"));
assert.ok(inventory.some((row) => row.category === "future" && row.recommendation === "archive"));

const buildNav = readFileSync(join(process.cwd(), "lib/platform/build-nav.ts"), "utf8");
assert.match(buildNav, /shouldShowLegacySkillsMarketplaceNav/);
assert.match(buildNav, /isLegacySkillsMarketplaceNavId/);

assert.equal(
  LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS.productCenter,
  "/platform/product/management",
);

console.log("legacy-skills-marketplace.test.ts: ok", inventory.length);
