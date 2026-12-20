import assert from "node:assert/strict";
import test from "node:test";
import { resolveAppKompisAskDecision } from "./resolve-ask-access-policy";

test("personal APP accounts can ask Kompis without an organization", () => {
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "membership_missing",
      organizationId: null,
    }),
    { ok: true, organizationId: null },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "organization_missing",
      organizationId: null,
    }),
    { ok: true, organizationId: null },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "user_not_provisioned",
      organizationId: null,
    }),
    { ok: true, organizationId: null },
  );
});

test("company APP states keep the resolved organization and ignore missing ids", () => {
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "ready",
      organizationId: "org-a",
    }),
    { ok: true, organizationId: "org-a" },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "license_inactive",
      organizationId: "org-a",
    }),
    { ok: true, organizationId: "org-a" },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "ready",
      organizationId: null,
    }),
    { ok: true, organizationId: null },
  );
});

test("personal ask never inherits a stray organization id", () => {
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "membership_missing",
      organizationId: "org-other",
    }),
    { ok: true, organizationId: null },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "selection_required",
      organizationId: "org-first",
    }),
    { ok: true, organizationId: null },
  );
});

test("unauthenticated and denied APP states stay closed", () => {
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: false,
      state: "unauthenticated",
      organizationId: null,
    }),
    { ok: false, status: 401, error: "unauthorized" },
  );
  assert.deepEqual(
    resolveAppKompisAskDecision({
      authenticated: true,
      state: "access_denied",
      organizationId: "org-a",
    }),
    { ok: false, status: 403, error: "forbidden" },
  );
});
