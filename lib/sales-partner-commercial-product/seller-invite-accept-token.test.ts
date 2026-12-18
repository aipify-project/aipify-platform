/**
 * Invite accept token hashing contract — mirrors APP accept API.
 * Raw tokens are never persisted; only SHA-256 hex is sent to Core.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isAcceptableRawToken(token: string): boolean {
  const t = token.trim();
  return t.length >= 16 && t.length <= 256;
}

assert.equal(isAcceptableRawToken(""), false);
assert.equal(isAcceptableRawToken("short"), false);
assert.equal(isAcceptableRawToken("x".repeat(16)), true);
assert.equal(isAcceptableRawToken("x".repeat(256)), true);
assert.equal(isAcceptableRawToken("x".repeat(257)), false);

const a = hashInviteToken("token-fixture-aaaaaaaa");
const b = hashInviteToken("token-fixture-aaaaaaaa");
const c = hashInviteToken("token-fixture-bbbbbbbb");
assert.equal(a, b);
assert.notEqual(a, c);
assert.match(a, /^[0-9a-f]{64}$/);
assert.equal(a.includes("token-fixture"), false);

console.log("seller-invite-accept-token.test.ts: ok");
