import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

assert.equal(
  sha256("docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql"),
  "b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999",
);
assert.equal(
  sha256("docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql"),
  "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
);
assert.equal(
  sha256("docs/platform/sql-candidates/restore_organization_user_v1.sql"),
  "ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91",
);
assert.equal(
  sha256("docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql"),
  "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
);
assert.equal(
  sha256("docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql"),
  "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
);

const prereq = read("docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql");
assert.match(prereq, /Cannot suspend the last active owner/);
assert.match(prereq, /Cannot demote the last active owner/);
assert.match(prereq, /create table if not exists public\.team_invitations/);
assert.match(prereq, /create table if not exists public\.organization_audit_logs/);
assert.match(prereq, /_mta_require_organization\(p_organization_id uuid default null\)/);
assert.match(prereq, /_app_is_non_production_identity\(/);
assert.match(prereq, /p_email text/);
assert.match(prereq, /p_full_name text/);
assert.doesNotMatch(prereq, /insert into public\.users/i);
assert.doesNotMatch(prereq, /insert into auth\.users/i);
assert.doesNotMatch(prereq, /copy\s+.*auth\.users/i);
assert.doesNotMatch(prereq, /\bdrop table public\./i);
assert.match(prereq, /left join auth\.users/);

assert.match(
  read("lib/website-kompis-appearance/activation-gate.ts"),
  /export const WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false/,
);
assert.match(
  read("lib/website-kompis-appearance/published-snapshot.ts"),
  /export const WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE = false/,
);
assert.match(
  read("lib/app-portal/team/invite-transport.ts"),
  /export const TEAM_INVITE_DELIVERY_CONNECTED = false/,
);
assert.match(
  read("lib/kompis-multi-website/agent1-contract.ts"),
  /purchaseCtaAllowed:\s*false/,
);
assert.match(
  read("lib/app-portal/integrations/customer-catalog-visibility.ts"),
  /CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS[\s\S]*stripe[\s\S]*canva/,
);
assert.match(
  read("lib/kompis-design-pack/themes.ts"),
  /export const DESIGN_STUDIO_THEME_IDS = \[/,
);
assert.equal(
  (read("lib/kompis-design-pack/themes.ts").match(/"[a-z0-9_]+"/g) || []).length >= 10,
  true,
);

const decisions = read("docs/platform/AIPIFY_APP_CORE_DEPENDENCY_RESOLUTION_MASTER_V13_YES_DECISIONS.md");
assert.match(decisions, /b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999/);
assert.match(decisions, /Agent 2 does not apply/);

console.log("core-dependency-resolution-v13.test.ts: ok");
