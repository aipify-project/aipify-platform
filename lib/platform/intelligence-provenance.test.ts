import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyIntelligenceProvenance } from "./intelligence-provenance";

const JUNE_2025 = "2025-06-15T12:00:00.000Z";
const RECENT = "2026-12-04T12:00:00.000Z";
const NOW = Date.parse("2026-12-05T00:00:00.000Z");

test("known seed title is fixture_or_seed", () => {
  const result = classifyIntelligenceProvenance({
    title: "Support tickets peak near trial expiration",
    environment: "pilot",
    lastDetected: RECENT,
    nowMs: NOW,
  });
  assert.equal(result.kind, "fixture_or_seed");
});

test("system-seed approved_by is fixture_or_seed", () => {
  const result = classifyIntelligenceProvenance({
    title: "Any operational sounding title",
    approvedBy: "system-seed",
    recordedAt: RECENT,
    nowMs: NOW,
  });
  assert.equal(result.kind, "fixture_or_seed");
});

test("environment alone never becomes verified_operational", () => {
  const result = classifyIntelligenceProvenance({
    title: "Fresh looking pattern",
    environment: "production",
    lastDetected: RECENT,
    nowMs: NOW,
  });
  assert.equal(result.kind, "unknown");
  assert.match(result.reason, /no_operational_evidence/);
});

test("old timestamp without seed cue is historical", () => {
  const result = classifyIntelligenceProvenance({
    title: "Older pattern",
    environment: "internal",
    recordedAt: JUNE_2025,
    nowMs: NOW,
  });
  assert.equal(result.kind, "historical");
});

test("verified_operational requires explicit evidence", () => {
  const result = classifyIntelligenceProvenance({
    title: "Live healing run",
    environment: "staging",
    recordedAt: RECENT,
    operationalEvidence: true,
    nowMs: NOW,
  });
  assert.equal(result.kind, "verified_operational");
});
