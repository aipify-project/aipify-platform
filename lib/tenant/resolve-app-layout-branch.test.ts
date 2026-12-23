import assert from "node:assert/strict";
import {
  isAcademyLearnerSurface,
  isGrowthPartnerAppSurface,
  isPersonalWorkspaceSurface,
  isSalesPartnerAppSurface,
  isSalesPartnerInviteAcceptSurface,
  isSellerAppSurface,
  resolveAppLayoutBranch,
} from "@/lib/tenant/resolve-app-layout-branch";

console.log("resolve-app-layout-branch.test.ts");

assert.equal(
  resolveAppLayoutBranch({ state: "membership_missing", hasPlatformAccess: true }),
  "platform",
);

assert.equal(
  resolveAppLayoutBranch({
    state: "membership_missing",
    hasPlatformAccess: true,
    pathname: "/app/sales-partner/settings",
  }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({
    state: "membership_missing",
    hasPlatformAccess: true,
    pathname: "/app/executive",
  }),
  "platform",
);

assert.equal(isSalesPartnerAppSurface("/app/sales-partner"), true);
assert.equal(isSalesPartnerAppSurface("/app/sales-partner/settings"), true);
assert.equal(isSalesPartnerAppSurface("/app/settings"), false);
assert.equal(isSalesPartnerInviteAcceptSurface("/app/sales-partner/invite/accept"), true);
assert.equal(isSalesPartnerInviteAcceptSurface("/app/sales-partner"), false);
assert.equal(isGrowthPartnerAppSurface("/app/growth-partner"), true);
assert.equal(isGrowthPartnerAppSurface("/app/growth-partner/training"), true);
assert.equal(isGrowthPartnerAppSurface("/app/settings"), false);
assert.equal(isAcademyLearnerSurface("/app/academy"), true);
assert.equal(isAcademyLearnerSurface("/app/academy/studio"), false);
assert.equal(isSellerAppSurface("/app/growth-partner"), true);
assert.equal(isSellerAppSurface("/app/academy"), true);
assert.equal(isSellerAppSurface("/app/academy/courses/course-1"), true);
assert.equal(isSellerAppSurface("/app/academy/studio"), false);
assert.equal(isSellerAppSurface("/app/profile"), true);
assert.equal(isSellerAppSurface("/app/profile/"), true);
assert.equal(isSellerAppSurface("/app/notifications"), true);
assert.equal(isSellerAppSurface("/app/account/notifications"), true);
assert.equal(isSellerAppSurface("/app/account/notification-settings"), true);
assert.equal(isSellerAppSurface("/app/support"), true);
assert.equal(isSellerAppSurface("/app/support/requests"), true);
assert.equal(isSellerAppSurface("/app/support/requests/case-1"), true);
assert.equal(isSellerAppSurface("/app/executive"), false);
assert.equal(isPersonalWorkspaceSurface("/app"), true);
assert.equal(isPersonalWorkspaceSurface("/app/store"), true);
assert.equal(isPersonalWorkspaceSurface("/app/profile"), true);
assert.equal(isPersonalWorkspaceSurface("/app/settings/company-profile"), true);
assert.equal(isPersonalWorkspaceSurface("/app/support/knowledge"), true);
assert.equal(isPersonalWorkspaceSurface("/app/academy"), true);
assert.equal(isPersonalWorkspaceSurface("/app/academy/studio"), false);
assert.equal(isPersonalWorkspaceSurface("/app/executive"), false);

assert.equal(
  resolveAppLayoutBranch({
    state: "membership_missing",
    hasPlatformAccess: true,
    pathname: "/app/growth-partner",
  }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "membership_missing", hasPlatformAccess: false }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "user_not_provisioned", hasPlatformAccess: false }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "organization_missing", hasPlatformAccess: false }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "selection_required", hasPlatformAccess: false }),
  "bootstrap",
);

assert.equal(
  resolveAppLayoutBranch({ state: "ready", hasPlatformAccess: false }),
  "shell",
);

assert.equal(
  resolveAppLayoutBranch({ state: "subscription_inactive", hasPlatformAccess: false }),
  "shell",
);

assert.equal(
  resolveAppLayoutBranch({ state: "license_inactive", hasPlatformAccess: false }),
  "shell",
);

assert.equal(
  resolveAppLayoutBranch({ state: "organization_missing", hasPlatformAccess: true }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "user_not_provisioned", hasPlatformAccess: true }),
  "personal",
);

assert.equal(
  resolveAppLayoutBranch({ state: "unauthenticated", hasPlatformAccess: false }),
  "bootstrap",
);

assert.equal(
  resolveAppLayoutBranch({ state: "access_denied", hasPlatformAccess: false }),
  "bootstrap",
);

console.log("resolve-app-layout-branch.test.ts: all assertions passed");
