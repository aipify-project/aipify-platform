import assert from "node:assert/strict";
import {
  assertEmailStudioOrganizationId,
  assertEmailStudioProgramScope,
  assertEmailStudioTenantMatch,
  assertEmailStudioWriteRole,
} from "./persistence-auth";

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const PROG_A = "33333333-3333-4333-8333-333333333333";

assert.equal(assertEmailStudioOrganizationId(null).ok, false);
assert.equal(assertEmailStudioOrganizationId("").ok, false);
assert.equal(assertEmailStudioOrganizationId("not-a-uuid").ok, false);
assert.equal(assertEmailStudioOrganizationId(ORG_A).ok, true);

assert.equal(
  assertEmailStudioTenantMatch({
    expectedOrganizationId: ORG_A,
    actualOrganizationId: ORG_B,
  }).ok,
  false,
);
assert.equal(
  assertEmailStudioTenantMatch({
    expectedOrganizationId: ORG_A,
    actualOrganizationId: ORG_A,
  }).ok,
  true,
);
assert.equal(
  assertEmailStudioTenantMatch({
    expectedOrganizationId: ORG_A,
    actualOrganizationId: null,
  }).ok,
  false,
);

assert.equal(
  assertEmailStudioProgramScope({
    expectedProgramId: null,
    actualProgramId: PROG_A,
  }).ok,
  false,
);
assert.equal(
  assertEmailStudioProgramScope({
    expectedProgramId: PROG_A,
    actualProgramId: PROG_A,
  }).ok,
  true,
);
assert.equal(
  assertEmailStudioProgramScope({
    expectedProgramId: null,
    actualProgramId: null,
  }).ok,
  true,
);

assert.equal(assertEmailStudioWriteRole({ organizationRole: "staff" }).ok, false);
assert.equal(assertEmailStudioWriteRole({ organizationRole: "read_only" }).ok, false);
assert.equal(assertEmailStudioWriteRole({ organizationRole: "owner" }).ok, true);
assert.equal(assertEmailStudioWriteRole({ organizationRole: "admin" }).ok, true);
assert.equal(assertEmailStudioWriteRole({ isPlatformAdmin: true }).ok, true);
assert.equal(assertEmailStudioWriteRole({}).ok, false);

console.log("email-studio/persistence-auth.test.ts: ok");
