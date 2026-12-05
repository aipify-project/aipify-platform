/**
 * Contract + security surface tests for Announcement Center STABLE V3 candidate.
 * Does not apply SQL. No sensitive data.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { asRate, parseGlobalAnnouncementCenter } from "./parse";

const V3_PATH =
  "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3.sql";
const ROLLBACK_PATH =
  "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v3_rollback.sql";
const V1_HOLD =
  "fbb6f2d08a0add8a5b7a9ab8247baf5e908c7215a3787967e6316f4df8bdf727";
const V2_HOLD =
  "b9cfcbebf636d10a2387cb9a81b797ded8f821af9252d90eaf3dce1eac83c3e7";

const v3 = readFileSync(V3_PATH, "utf8");
const rollback = readFileSync(ROLLBACK_PATH, "utf8");
const v3Sha = createHash("sha256").update(v3).digest("hex");
const rollbackSha = createHash("sha256").update(rollback).digest("hex");

const executable = v3
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

assert.notEqual(v3Sha, V1_HOLD);
assert.notEqual(v3Sha, V2_HOLD);

// No invented delivery default in executable body
assert.doesNotMatch(executable, /98\.5/);
assert.doesNotMatch(executable, /\binsert into public\.global_announcements\b/i);
assert.doesNotMatch(executable, /\bupdate public\.global_announcements\b/i);

// Non-null delivery sample size
assert.match(executable, /count\(delivery_success_rate\)/);
assert.match(executable, /mean_of_non_null_announcement_analytics_rates/);
assert.match(executable, /delivery_success_rate_sample_size/);

// LIMIT before agg + deterministic tie-break
assert.match(executable, /order by a\.created_at desc, a\.id desc\s+limit 50/i);

// Security: helper requires admin + revoke authenticated (no grant)
assert.match(executable, /_gacc272_require_platform_admin\(\)/);
assert.match(
  executable,
  /revoke all on function public\._gacc272_build_row\(uuid\) from authenticated/i,
);
assert.doesNotMatch(
  executable,
  /grant execute on function public\._gacc272_build_row\(uuid\) to authenticated/i,
);

// Main RPC still granted to authenticated (gated internally)
assert.match(
  executable,
  /grant execute on function public\.get_global_announcement_center\(jsonb\) to authenticated/i,
);

// Rollback must not regrant helper to authenticated
assert.doesNotMatch(
  rollback,
  /grant execute on function public\._gacc272_build_row\(uuid\) to authenticated/i,
);
assert.match(
  rollback,
  /revoke all on function public\._gacc272_build_row\(uuid\) from authenticated/i,
);

// Parse semantics: unavailable null vs verified zero
assert.equal(asRate(null), null);
assert.equal(asRate(0), 0);

const unavailable = parseGlobalAnnouncementCenter({
  overview: {
    active_announcements: 0,
    scheduled_messages: 0,
    draft_messages: 0,
    targeted_campaigns: 0,
    delivery_success_rate: null,
    delivery_success_rate_status: "unavailable",
    messages_requiring_review: 0,
  },
  announcements: [],
});
assert.ok(unavailable);
assert.equal(unavailable.overview.delivery_success_rate, null);

const verifiedZero = parseGlobalAnnouncementCenter({
  overview: {
    active_announcements: 1,
    scheduled_messages: 0,
    draft_messages: 0,
    targeted_campaigns: 0,
    delivery_success_rate: 0,
    delivery_success_rate_status: "verified",
    delivery_success_rate_basis: "mean_of_non_null_announcement_analytics_rates",
    messages_requiring_review: 0,
  },
  announcements: [],
});
assert.ok(verifiedZero);
assert.equal(verifiedZero.overview.delivery_success_rate, 0);

console.log(
  JSON.stringify({
    ok: true,
    v3_sha256: v3Sha,
    rollback_sha256: rollbackSha,
    security: {
      helper_authenticated_grant: false,
      helper_admin_gate: true,
      main_rpc_authenticated_grant: true,
    },
  }),
);
