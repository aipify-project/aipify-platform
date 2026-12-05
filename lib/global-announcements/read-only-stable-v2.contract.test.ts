/**
 * Contract tests for Announcement Center read-only STABLE V2 SQL candidate.
 * Does not apply SQL. Validates sealed file properties and parse behavior.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { asRate, parseGlobalAnnouncementCenter } from "./parse";

const V2_PATH =
  "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v2.sql";
const ROLLBACK_PATH =
  "docs/platform/sql-candidates/get_global_announcement_center_read_only_stable_v2_rollback.sql";
const V1_HOLD_SHA =
  "fbb6f2d08a0add8a5b7a9ab8247baf5e908c7215a3787967e6316f4df8bdf727";

const v2 = readFileSync(V2_PATH, "utf8");
const rollback = readFileSync(ROLLBACK_PATH, "utf8");
const v2Sha = createHash("sha256").update(v2).digest("hex");
const rollbackSha = createHash("sha256").update(rollback).digest("hex");

/** Strip SQL line comments before executable-body assertions. */
const v2Executable = v2
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

assert.notEqual(v2Sha, V1_HOLD_SHA, "V2 must differ from held V1");

// No invented delivery default in executable body
assert.doesNotMatch(v2Executable, /98\.5/);
assert.match(v2, /delivery_success_rate_status/);
assert.match(v2, /mean_of_announcement_analytics_rows/);
assert.match(v2, /unavailable/);

// No read-path writes
assert.doesNotMatch(v2, /\binsert into public\.global_announcements\b/i);
assert.doesNotMatch(v2, /\bupdate public\.global_announcements\b/i);
assert.doesNotMatch(v2, /\bdelete from public\.global_announcements\b/i);

// STABLE + SECURITY DEFINER + search_path
assert.match(v2, /language plpgsql\s+stable/i);
assert.match(v2, /security definer/i);
assert.match(v2, /set search_path = public/i);
assert.match(v2, /_gacc272_require_platform_admin/);

// LIMIT before aggregate (sorted subquery)
assert.match(
  v2,
  /order by a\.created_at desc\s+limit 50\s*\)\s*x/i,
);
assert.doesNotMatch(
  v2,
  /jsonb_agg\(public\._gacc272_build_row\(a\.id\)[\s\S]*?from public\.global_announcements a[\s\S]*?limit 50;/i,
);

// Effective expired in build_row + overview + filter
assert.match(v2, /then 'expired'/);
assert.match(v2, /expired_announcements/);
assert.match(v2, /stored_status/);

// Grants / revoke
assert.match(v2, /revoke all on function public\.get_global_announcement_center\(jsonb\) from public, anon/i);
assert.match(v2, /grant execute on function public\.get_global_announcement_center\(jsonb\) to authenticated/i);

// Rollback restores capture-era body (intentionally contains INSERT for recovery)
assert.match(rollback, /insert into public\.global_announcements/i);
assert.match(rollback, /98\.5/);
assert.match(rollback, /revoke all on function public\.get_global_announcement_center/i);

// Parse: empty / unavailable rate vs verified zero
assert.equal(asRate(null), null);
assert.equal(asRate(0), 0);
assert.equal(asRate(98.5), 98.5);

const empty = parseGlobalAnnouncementCenter({
  is_empty: true,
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
  analytics_summary: [],
  audit: [],
});
assert.ok(empty);
assert.equal(empty.overview.delivery_success_rate, null);
assert.equal(empty.is_empty, true);

const verifiedZero = parseGlobalAnnouncementCenter({
  overview: {
    active_announcements: 1,
    scheduled_messages: 0,
    draft_messages: 0,
    targeted_campaigns: 0,
    delivery_success_rate: 0,
    delivery_success_rate_status: "verified",
    delivery_success_rate_basis: "mean_of_announcement_analytics_rows",
    messages_requiring_review: 0,
  },
  announcements: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      title: "T",
      summary: "S",
      full_content: "C",
      category: "system_update",
      audience: "all_customers",
      status: "expired",
      delivery_channels: ["in_app"],
      publish_at: null,
      expire_at: "2020-01-01T00:00:00Z",
      scheduled_at: null,
      requires_approval: false,
      approval_status: "not_required",
      created_by: "ops",
      audience_filters: {},
      created_at: "2020-01-01T00:00:00Z",
      analytics: { views: 0, email_opens: 0, click_rate: 0, delivery_success_rate: 0 },
    },
  ],
});
assert.ok(verifiedZero);
assert.equal(verifiedZero.overview.delivery_success_rate, 0);
assert.equal(verifiedZero.announcements[0]?.status, "expired");

console.log(
  JSON.stringify({
    ok: true,
    v2_sha256: v2Sha,
    rollback_sha256: rollbackSha,
  }),
);
