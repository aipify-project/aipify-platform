import assert from "node:assert/strict";
import test from "node:test";
import {
  hasOperationalModule,
  resolveEffectiveModuleAccess,
} from "./module-entitlement-effective";

const now = new Date("2026-12-17T12:00:00.000Z");

test("active without expiry is operational", () => {
  const r = resolveEffectiveModuleAccess(
    { moduleKey: "kompis_bedrift", status: "active", expiresAt: null },
    now,
  );
  assert.equal(r.operational, true);
  assert.equal(r.reason, "active");
});

test("active with future expiry is operational", () => {
  const r = resolveEffectiveModuleAccess(
    {
      moduleKey: "kompis_bedrift",
      status: "active",
      expiresAt: "2026-12-31T00:00:00.000Z",
    },
    now,
  );
  assert.equal(r.operational, true);
});

test("active past expiry is not operational (expiry wins over stored active)", () => {
  const r = resolveEffectiveModuleAccess(
    {
      moduleKey: "kompis_bedrift",
      status: "active",
      expiresAt: "2026-12-01T00:00:00.000Z",
    },
    now,
  );
  assert.equal(r.operational, false);
  assert.equal(r.reason, "expired");
});

test("trial with valid window is operational; expired trial is not", () => {
  assert.equal(
    resolveEffectiveModuleAccess(
      {
        moduleKey: "kompis_bedrift",
        status: "trial",
        expiresAt: "2026-12-31T00:00:00.000Z",
      },
      now,
    ).operational,
    true,
  );
  assert.equal(
    resolveEffectiveModuleAccess(
      {
        moduleKey: "kompis_bedrift",
        status: "trial",
        expiresAt: "2026-12-10T00:00:00.000Z",
      },
      now,
    ).operational,
    false,
  );
});

test("revoked / disabled fail closed", () => {
  assert.equal(
    resolveEffectiveModuleAccess({ moduleKey: "x", status: "revoked" }, now).operational,
    false,
  );
  assert.equal(
    resolveEffectiveModuleAccess(
      { moduleKey: "x", status: "active", enabled: false },
      now,
    ).operational,
    false,
  );
});

test("hasOperationalModule matches key case-insensitively", () => {
  const rows = [
    {
      moduleKey: "kompis_bedrift",
      status: "active",
      expiresAt: "2026-12-31T00:00:00.000Z",
    },
  ];
  assert.equal(hasOperationalModule(rows, "KOMPIS_BEDRIFT", now), true);
  assert.equal(hasOperationalModule(rows, "kompis_web", now), false);
});
