import assert from "node:assert/strict";
import {
  buildSupportOpsSkillsRuntimeInventory,
  findDuplicateSkillDisplayNames,
} from "./skills-runtime-inventory";

const rows = buildSupportOpsSkillsRuntimeInventory();
assert.ok(rows.length >= 5);
assert.ok(rows.some((r) => r.skillId === "support-assistant"));
assert.ok(rows.some((r) => r.skillId === "quality-guardian" && r.disposition === "hide_from_marketplace"));

const dups = findDuplicateSkillDisplayNames();
assert.ok(Array.isArray(dups));

console.log("skills-runtime-inventory.test.ts: ok");
