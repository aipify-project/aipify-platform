import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { deriveCspCertificateId, parseCspCertificateId } from "./certificate";

test("certificate verify path prefix stays public and stable", () => {
  const id = deriveCspCertificateId("00000000-0000-4000-8000-000000000001", "kompis_web");
  assert.equal(id, "kompis_web-00000000-0000-4000-8000-000000000001");
  assert.deepEqual(parseCspCertificateId(id), {
    productKey: "kompis_web",
    partnerId: "00000000-0000-4000-8000-000000000001",
  });
  assert.equal(`/partners/academy/verify/${id}`.includes(".."), false);
});

test("invalid certificate ids are rejected by pattern used in public verify", () => {
  const bad = ["", "../x", "a".repeat(3), "a".repeat(100), "evil.com/x"];
  const pattern = /^[0-9a-zA-Z_-]{8,80}$/;
  for (const value of bad) {
    assert.equal(pattern.test(value), false, value);
  }
  assert.equal(
    pattern.test(deriveCspCertificateId("00000000-0000-4000-8000-000000000001", "kompis_web")),
    true,
  );
});

test("public verify can resolve learner certificates without a CSP partner row", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "lib/certified-sales-partner/academy/verify-certificate.ts"),
    "utf8",
  );
  assert.match(src, /learner_auth_user_id/);
  assert.match(src, /growth_partner_app_profiles/);
  assert.match(src, /suspended/);
  assert.match(src, /revoked/);
});

test("legacy UUID-only certificate ids are not reversible (no table scan)", () => {
  assert.equal(parseCspCertificateId("0b9f1c6e-2c1d-4a77-9c0e-5a3f1d2e7b10"), null);
});

test("company product certificate ids remain reversible within the 80-char pattern", () => {
  const id = deriveCspCertificateId(
    "00000000-0000-4000-8000-000000000001",
    "c_0123456789abcdef0123456789abcd",
  );
  assert.equal(/^[0-9a-zA-Z_-]{8,80}$/.test(id), true);
  assert.equal(parseCspCertificateId(id)?.productKey, "c_0123456789abcdef0123456789abcd");
});
