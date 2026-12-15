import assert from "node:assert/strict";
import {
  buildEmailStudioV4GapInventory,
  emailStudioTransportDisarmed,
} from "./v4-gap-inventory";

const rows = buildEmailStudioV4GapInventory();
assert.ok(rows.length >= 8);
assert.equal(emailStudioTransportDisarmed(), true);
assert.ok(rows.every((r) => r.id.length > 0));
assert.ok(rows.some((r) => r.id === "E06_test_send" && r.status === "disarmed"));
assert.ok(rows.some((r) => r.area === "language_center"));

console.log("email-studio/v4-gap-inventory.test.ts: ok");
