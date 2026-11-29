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

const preflight = read("lib/app-portal/team/bedrift-staging-activation-preflight.ts");
assert.match(preflight, /YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4/);
assert.match(preflight, /export function canApplyV14StagingSql/);
assert.match(preflight, /BEDRIFT_STAGING_INSPECT_V14/);

const panel = read("components/app/team/TeamCenterPanel.tsx");
assert.match(panel, /does not exist\|could not find the function/);
assert.match(panel, /setUnavailable\(missingRpc\)/);

const result = read("docs/platform/AIPIFY_APP_CORE_ACTIVATION_EXECUTION_V14_RESULT.md");
assert.match(result, /YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4/);
assert.match(result, /SQL \*\*SKIP\*\*/);

assert.match(
  read("lib/website-kompis-appearance/activation-gate.ts"),
  /export const WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false/,
);

console.log("core-activation-execution-v14.test.ts: ok");
