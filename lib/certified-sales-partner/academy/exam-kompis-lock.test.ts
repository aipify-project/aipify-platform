import assert from "node:assert/strict";
import test from "node:test";
import {
  buildExamKompisLockPayload,
  readExamKompisLock,
  sealExamKompisLock,
} from "./exam-kompis-lock";

const ENV = {
  NODE_ENV: "test",
  AIPIFY_CSP_EXAM_LOCK_SECRET: "test-exam-lock-secret-key-32b!",
} as unknown as NodeJS.ProcessEnv;

test("seal and read active lock for matching user", () => {
  const payload = buildExamKompisLockPayload({
    userId: "user-1",
    productKey: "kompis_bedrift",
    courseKey: "kompis_bedrift_v1",
    mode: "certification",
    nowMs: 1_000_000,
  });
  const sealed = sealExamKompisLock(payload, ENV);
  assert.ok(sealed);
  const check = readExamKompisLock(sealed, "user-1", { nowMs: 1_000_100, env: ENV });
  assert.equal(check.active, true);
  if (check.active) {
    assert.equal(check.payload.productKey, "kompis_bedrift");
    assert.equal(check.reason, "kompis_disabled_during_exam");
  }
});

test("expired lock is inactive", () => {
  const payload = buildExamKompisLockPayload({
    userId: "user-1",
    productKey: "kompis_web",
    courseKey: "kompis_web_v1",
    mode: "practice",
    nowMs: 1_000_000,
    ttlMs: 1_000,
  });
  const sealed = sealExamKompisLock(payload, ENV);
  assert.ok(sealed);
  const check = readExamKompisLock(sealed, "user-1", { nowMs: 1_002_000, env: ENV });
  assert.equal(check.active, false);
});

test("tampered cookie fails closed", () => {
  const payload = buildExamKompisLockPayload({
    userId: "user-1",
    productKey: "sales_partner",
    courseKey: "sales_partner_v1",
    mode: "certification",
    nowMs: 1_000_000,
  });
  const sealed = sealExamKompisLock(payload, ENV);
  assert.ok(sealed);
  const tampered = `${sealed.slice(0, -4)}xxxx`;
  const check = readExamKompisLock(tampered, "user-1", { nowMs: 1_000_100, env: ENV });
  assert.equal(check.active, true);
  if (check.active) assert.equal(check.failClosed, true);
});

test("user mismatch fails closed", () => {
  const payload = buildExamKompisLockPayload({
    userId: "user-1",
    productKey: "kompis_web",
    courseKey: "kompis_web_v1",
    mode: "certification",
    nowMs: 1_000_000,
  });
  const sealed = sealExamKompisLock(payload, ENV);
  assert.ok(sealed);
  const check = readExamKompisLock(sealed, "user-2", { nowMs: 1_000_100, env: ENV });
  assert.equal(check.active, true);
  if (check.active) assert.equal(check.failClosed, true);
});

test("missing cookie is inactive", () => {
  assert.equal(readExamKompisLock(null, "user-1", { env: ENV }).active, false);
  assert.equal(readExamKompisLock("", "user-1", { env: ENV }).active, false);
});
