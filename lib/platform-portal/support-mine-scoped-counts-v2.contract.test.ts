/**
 * Contract: Mine-scoped counts V2 — required UUID, no DEFAULT, explicit NULL::uuid wrapper.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const forwardPath = join(
  root,
  "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2.sql",
);
const rollbackPath = join(
  root,
  "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_rollback.sql",
);

const forward = readFileSync(forwardPath, "utf8");
const rollback = readFileSync(rollbackPath, "utf8");

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

const forwardSha = sha256(forward);
const rollbackSha = sha256(rollback);

assert.match(
  forward,
  /create or replace function public\.get_platform_app_portal_support_request_counts\(\s*p_assigned_support_owner_id uuid\s*\)/i,
  "uuid overload must require uuid with no DEFAULT",
);
assert.doesNotMatch(
  forward,
  /p_assigned_support_owner_id uuid\s+default\s+null/i,
  "V2 must not use DEFAULT NULL on uuid overload",
);
assert.match(
  forward,
  /get_platform_app_portal_support_request_counts\(\s*null::uuid\s*\)/i,
  "zero-arg wrapper must call scoped overload with explicit NULL::uuid",
);
assert.match(
  forward,
  /Support request counts unavailable/i,
  "non-auth failures must not be rewritten only as access denied",
);
assert.match(
  forward,
  /in \('web', 'partner'\)/,
  "visibility must match list/live All counts channel rule",
);
assert.doesNotMatch(forward, /'merchant'/, "do not invent merchant channel in All semantics");

assert.match(
  rollback,
  /drop function if exists public\.get_platform_app_portal_support_request_counts\(uuid\)/i,
);
assert.match(
  rollback,
  /create or replace function public\.get_platform_app_portal_support_request_counts\(\)/i,
);

console.log(
  JSON.stringify(
    {
      ok: true,
      forwardSha,
      rollbackSha,
      forwardPath: "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2.sql",
      rollbackPath:
        "docs/platform/sql-candidates/platform_support_mine_scoped_counts_v2_rollback.sql",
    },
    null,
    2,
  ),
);
