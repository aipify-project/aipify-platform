import assert from "node:assert/strict";
import { passwordsConfirmReady } from "./password-confirm";

assert.equal(passwordsConfirmReady("", ""), false);
assert.equal(passwordsConfirmReady("short", "short"), false);
assert.equal(passwordsConfirmReady("longenough", "mismatch1"), false);
assert.equal(passwordsConfirmReady("longenough", "longenough"), true);

console.log("password-match-hint.test.ts: OK");
