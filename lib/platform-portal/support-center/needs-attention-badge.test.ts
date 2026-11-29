import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseSupportNeedsAttentionCount,
  supportNeedsAttentionBadgeText,
} from "./needs-attention-badge";

// Fail-closed: every failure path is null, never 0.
assert.equal(parseSupportNeedsAttentionCount(false, { ok: true, counts: { waiting: 4 } }), null);
assert.equal(parseSupportNeedsAttentionCount(true, null), null);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: false }), null);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true }), null);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true, counts: {} }), null);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true, counts: { waiting: "x" } }), null);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true, counts: { waiting: -1 } }), null);

// Proven values.
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true, counts: { waiting: 4 } }), 4);
assert.equal(parseSupportNeedsAttentionCount(true, { ok: true, counts: { waiting: 0 } }), 0);
assert.equal(
  parseSupportNeedsAttentionCount(true, { ok: true, counts: { waiting: 9, waiting_for_aipify: 2 } }),
  2,
);
assert.equal(
  parseSupportNeedsAttentionCount(true, {
    ok: true,
    counts: { waiting: 9, waiting_for_aipify: 2, needs_attention: 5 },
  }),
  5,
);

// Badge visibility: only proven positive.
assert.equal(supportNeedsAttentionBadgeText(null), null);
assert.equal(supportNeedsAttentionBadgeText(0), null);
assert.equal(supportNeedsAttentionBadgeText(3), "3");
assert.equal(supportNeedsAttentionBadgeText(250), "99+");

// Wiring: sidebar renders badge only for the platform support item.
const sidebar = readFileSync("components/dashboard/GroupedSidebar.tsx", "utf8");
assert.match(sidebar, /isPlatform && item\.id === "support"[\s\S]{0,40}PlatformSupportNavBadge/);
const badge = readFileSync("components/platform/support-center/PlatformSupportNavBadge.tsx", "utf8");
assert.match(badge, /sr-only/);
assert.match(badge, /<svg/);
assert.doesNotMatch(badge, /setCount\(0\)/);

console.log("needs-attention-badge.test.ts: ok");
