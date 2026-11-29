import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BEDRIFT_MEMBER_STATUS_SQL,
  BEDRIFT_RESTORE_SQL,
  BEDRIFT_STAGING_INSPECT_V12,
  BEDRIFT_STAGING_PROJECT_REF,
  decideBedriftStagingApply,
} from "./bedrift-staging-activation-preflight";

const ROOT = process.cwd();

function sha256(rel: string): string {
  return createHash("sha256").update(readFileSync(join(ROOT, rel))).digest("hex");
}

assert.equal(sha256(BEDRIFT_MEMBER_STATUS_SQL.file), BEDRIFT_MEMBER_STATUS_SQL.sha256);
assert.equal(sha256(BEDRIFT_RESTORE_SQL.file), BEDRIFT_RESTORE_SQL.sha256);
assert.equal(BEDRIFT_STAGING_PROJECT_REF, "auedugihkduoaikfusqe");

const decision = decideBedriftStagingApply(BEDRIFT_STAGING_INSPECT_V12.present);
assert.equal(decision.memberStatus.apply, false);
assert.equal(decision.restore.apply, false);
if (decision.memberStatus.apply === false) {
  assert.ok(decision.memberStatus.missing.includes("public.get_customer_team_center()"));
  assert.ok(decision.memberStatus.missing.includes("public.team_invitations"));
  assert.ok(
    decision.memberStatus.missing.includes("public._app_is_non_production_identity(text,text)"),
  );
}
if (decision.restore.apply === false) {
  assert.ok(decision.restore.missing.includes("public._irp_require_permission"));
  assert.ok(decision.restore.missing.includes("public._mta_require_organization"));
}

const ready = decideBedriftStagingApply({
  get_customer_team_center: true,
  has_organization_permission: true,
  _app_is_non_production_identity: true,
  _presence_tenant_for_auth: true,
  team_invitations: true,
  organization_users: true,
  users: true,
  customers: true,
  _irp_require_permission: true,
  _mta_require_organization: true,
  _irp_log_identity_event: true,
});
assert.equal(ready.memberStatus.apply, true);
assert.equal(ready.restore.apply, true);

console.log("bedrift-staging-activation-preflight.test.ts: ok");
