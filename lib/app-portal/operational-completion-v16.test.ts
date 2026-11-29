import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  APPEARANCE_SNAPSHOT_GRANTS_SQL,
  APPEARANCE_SNAPSHOT_SQL,
  BEDRIFT_MEMBER_STATUS_SQL,
  BEDRIFT_PRODUCTION_INSPECT_V16,
  BEDRIFT_RESTORE_SQL,
  BEDRIFT_STAGING_INSPECT_V15_POST_APPLY,
} from "@/lib/app-portal/team/bedrift-staging-activation-preflight";

const ROOT = process.cwd();
function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}
function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}

assert.equal(sha256(BEDRIFT_MEMBER_STATUS_SQL.file), BEDRIFT_MEMBER_STATUS_SQL.sha256);
assert.equal(sha256(BEDRIFT_RESTORE_SQL.file), BEDRIFT_RESTORE_SQL.sha256);
assert.equal(sha256(APPEARANCE_SNAPSHOT_SQL.file), APPEARANCE_SNAPSHOT_SQL.sha256);
assert.equal(sha256(APPEARANCE_SNAPSHOT_GRANTS_SQL.file), APPEARANCE_SNAPSHOT_GRANTS_SQL.sha256);
assert.equal(
  sha256(BEDRIFT_PRODUCTION_INSPECT_V16.last_owner_sql.file),
  BEDRIFT_PRODUCTION_INSPECT_V16.last_owner_sql.sha256,
);

assert.equal(BEDRIFT_STAGING_INSPECT_V15_POST_APPLY.present.restore_organization_user, true);
assert.equal(BEDRIFT_STAGING_INSPECT_V15_POST_APPLY.present.appearance_published, true);
assert.equal(BEDRIFT_PRODUCTION_INSPECT_V16.present.restore_organization_user, false);
assert.equal(BEDRIFT_PRODUCTION_INSPECT_V16.present.appearance_published, false);
assert.equal(BEDRIFT_PRODUCTION_INSPECT_V16.present.member_status_ou_status, false);
assert.equal(BEDRIFT_PRODUCTION_INSPECT_V16.present.suspend_last_owner, false);

assert.match(read("app/api/app/team/action/route.ts"), /last_owner_protected/);
assert.match(read("components/app/team/TeamCenterPanel.tsx"), /lastOwnerProtected/);
assert.match(read("app/app/settings/page.tsx"), /AppLayoutClasses\.page/);
assert.match(read("app/app/profile/page.tsx"), /AppLayoutClasses\.pageWidth/);
assert.match(
  read("docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md"),
  /NOT APPLIED/,
);
assert.doesNotMatch(
  read("docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md"),
  /staging_bedrift_identity_team_prerequisite_v13\.sql.*qbcqoixhrvhnuwphefvw/,
);

// #637/#638 regression
assert.match(read("app/app/support/page.tsx"), /FOUNDATION_NAV_BINDINGS\.supportTickets/);
assert.match(read("lib/app/route-aliases.ts"), /"\/app\/support": "\/app\/support\/requests"/);
assert.match(
  read("components/app/settings/billing/SubscriptionWorkspace.tsx"),
  /connection\?section=domains/,
);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  assert.match(read(`locales/${loc}/customer-app/dashboard.json`), /"lastOwnerProtected"/);
  assert.match(
    read(`locales/${loc}/customer-app/portalStructure.json`),
    /"setupGuideHref": "\/app\/support\/knowledge"/,
  );
}

console.log("operational-completion-v16.test.ts: ok");
