import assert from "node:assert/strict";
import { deriveSessionFingerprint } from "./session-fingerprint";

function b64urlJson(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
}

function fakeJwt(payload: Record<string, unknown>): string {
  return `hdr.${b64urlJson(payload)}.sig`;
}

const withSession = fakeJwt({ sub: "user-1", session_id: "sess-abc" });
const withSid = fakeJwt({ sub: "user-1", sid: "sess-xyz" });
const subOnly = fakeJwt({ sub: "user-1" });
const refreshedSubOnly = fakeJwt({ sub: "user-1", exp: 999 });

assert.equal(
  deriveSessionFingerprint(withSession),
  deriveSessionFingerprint(fakeJwt({ sub: "user-1", session_id: "sess-abc", exp: 1 })),
  "session_id fingerprint stable across token refresh claims",
);

assert.equal(
  deriveSessionFingerprint(withSid),
  deriveSessionFingerprint(fakeJwt({ sub: "user-1", sid: "sess-xyz", iat: 2 })),
  "sid fingerprint stable across refresh",
);

assert.equal(
  deriveSessionFingerprint(subOnly),
  deriveSessionFingerprint(refreshedSubOnly),
  "sub fallback must not break when access token rotates",
);

assert.notEqual(
  deriveSessionFingerprint(withSession),
  deriveSessionFingerprint(fakeJwt({ sub: "user-1", session_id: "other" })),
);

console.log("session-fingerprint.test.ts: ok");
