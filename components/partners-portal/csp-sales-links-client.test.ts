import assert from "node:assert/strict";
import test from "node:test";
import { reusableCspSalesLink, type CspOwnLink } from "./csp-sales-links-client";

const link = (overrides: Partial<CspOwnLink> = {}): CspOwnLink => ({
  code: "csp-abcdefghijkl",
  channel: "other",
  productKey: "kompis_web",
  active: true,
  createdAt: "2026-12-22T17:18:32.572423+00:00",
  visits: 1,
  ...overrides,
});

test("reuse requires the same stored product and channel", () => {
  const existing = [link()];
  assert.equal(reusableCspSalesLink(existing, "other", "kompis_web")?.code, "csp-abcdefghijkl");
  assert.equal(reusableCspSalesLink(existing, "other", "kompis_bedrift"), undefined);
  assert.equal(reusableCspSalesLink(existing, "facebook", "kompis_web"), undefined);
});

test("unknown stored product reuses the active channel link until Core stores scope", () => {
  const existing = [link({ productKey: null })];
  assert.equal(reusableCspSalesLink(existing, "other", "kompis_web")?.code, "csp-abcdefghijkl");
  assert.equal(reusableCspSalesLink(existing, "facebook", "kompis_web"), undefined);
});
