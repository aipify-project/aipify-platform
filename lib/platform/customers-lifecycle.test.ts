import assert from "node:assert/strict";
import {
  filterCustomersByLifecycleScope,
  filterOperatingRegistryCustomers,
  isCustomerArchived,
  isCustomerSuspended,
  matchesCustomerLifecycleScope,
  summarizeOperatingRegistryCustomers,
} from "./customers-lifecycle";
import type { PlatformPortalCustomerRecord } from "@/lib/platform-portal/types";

function row(
  partial: Partial<PlatformPortalCustomerRecord>,
): PlatformPortalCustomerRecord {
  return {
    organizationId: "org",
    customerId: "cus",
    companyId: "co",
    legalName: "Example",
    organizationNumber: null,
    organizationSlug: null,
    customerStatus: "active",
    createdAt: null,
    subscriptionStatus: "active",
    subscriptionPlanKey: null,
    subscriptionPlanType: null,
    subscriptionPlanName: null,
    subscriptionBillingCycle: null,
    subscriptionCreatedAt: null,
    subscriptionUpdatedAt: null,
    isLifetime: false,
    primaryContactName: null,
    memberCount: 0,
    licenseServiceStatus: null,
    paymentOverdueSince: null,
    isPartnerAttributed: false,
    growthPartnerProfileId: null,
    growthPartnerPublicId: null,
    openSupportCount: 0,
    lastActivityAt: null,
    requiresAttention: false,
    customerNumber: "AIP-000001",
    ...partial,
  };
}

const active = row({});
const suspended = row({ customerStatus: "suspended" });
const pausedSub = row({ subscriptionStatus: "paused" });
const archived = row({ customerStatus: "archived" });
const cancelled = row({ customerStatus: "cancelled" });

assert.equal(isCustomerSuspended(active), false);
assert.equal(isCustomerSuspended(suspended), true);
assert.equal(isCustomerSuspended(pausedSub), false);
assert.equal(matchesCustomerLifecycleScope(pausedSub, "ordinary"), true);
assert.equal(matchesCustomerLifecycleScope(pausedSub, "suspended"), false);
assert.equal(isCustomerSuspended(row({ customerStatus: "paused" })), false);
assert.equal(isCustomerSuspended(row({ licenseServiceStatus: "paused" })), false);
assert.equal(isCustomerSuspended(archived), false);
assert.equal(isCustomerArchived(archived), true);
assert.equal(isCustomerArchived(cancelled), true);
assert.equal(matchesCustomerLifecycleScope(active, "ordinary"), true);
assert.equal(matchesCustomerLifecycleScope(suspended, "ordinary"), false);
assert.equal(matchesCustomerLifecycleScope(suspended, "suspended"), true);
assert.equal(matchesCustomerLifecycleScope(archived, "archived"), true);

const filtered = filterCustomersByLifecycleScope(
  [active, suspended, archived],
  "ordinary",
);
assert.deepEqual(
  filtered.map((item) => item.customerNumber),
  ["AIP-000001"],
);

const academyFixture = row({
  legalName: "Academy Catalog Probe",
  organizationSlug: "academy-issuer-catalog",
  customerNumber: null,
  subscriptionStatus: null,
});
assert.equal(
  filterOperatingRegistryCustomers([active, academyFixture], "ordinary").map((item) => item.legalName).join(","),
  "Example",
);
assert.equal(summarizeOperatingRegistryCustomers([active, academyFixture, suspended]).total, 1);
assert.equal(summarizeOperatingRegistryCustomers([active, academyFixture, suspended]).active, 1);
assert.equal(
  summarizeOperatingRegistryCustomers([
    row({ customerStatus: "active", subscriptionStatus: null }),
  ]).active,
  1,
);

console.log("customers-lifecycle.test.ts: ok");
