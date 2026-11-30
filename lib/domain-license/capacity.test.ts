/**
 * Domain / site-slot capacity derivation — V25 P0.
 */
import assert from "node:assert/strict";
import {
  countSlotOccupyingDomains,
  deriveDomainLicenseCapacity,
  isSyntheticOrganizationDomain,
  toLicenseSummaryFields,
} from "./capacity";

assert.equal(isSyntheticOrganizationDomain("acme.aipify.app"), true);
assert.equal(isSyntheticOrganizationDomain("example.com"), false);

assert.equal(
  countSlotOccupyingDomains([
    { domain: "example.com", domain_status: "active" },
    { domain: "www.example.com", domain_status: "active" },
    { domain: "tenant.aipify.app", domain_status: "active" },
  ]),
  1,
);

const twoTwoZero = deriveDomainLicenseCapacity({
  included: 1,
  purchasedAdditional: 1,
  domains: [
    { domain: "a.example", domain_status: "active" },
    { domain: "b.example", domain_status: "pending" },
  ],
  poolLoaded: true,
});
assert.equal(twoTwoZero.state, "meter");
assert.equal(twoTwoZero.total, 2);
assert.equal(twoTwoZero.used, 2);
assert.equal(twoTwoZero.available, 0);

const threeTwoOne = deriveDomainLicenseCapacity({
  included: 1,
  purchasedAdditional: 2,
  domains: [
    { domain: "a.example", domain_status: "active" },
    { domain: "b.example", domain_status: "active" },
  ],
  poolLoaded: true,
});
assert.equal(threeTwoOne.total, 3);
assert.equal(threeTwoOne.used, 2);
assert.equal(threeTwoOne.available, 1);

const missing = deriveDomainLicenseCapacity({
  included: null,
  purchasedAdditional: null,
  domains: [{ domain: "a.example", domain_status: "active" }],
  poolLoaded: false,
});
assert.equal(missing.state, "unknown");
assert.equal(toLicenseSummaryFields(missing), undefined);

const invalid = deriveDomainLicenseCapacity({
  included: null,
  purchasedAdditional: 0,
  domains: [],
  poolLoaded: true,
});
assert.equal(invalid.state, "unknown");
assert.ok(invalid.notes.includes("pool_fields_invalid"));

const over = deriveDomainLicenseCapacity({
  included: 1,
  purchasedAdditional: 0,
  domains: [
    { domain: "a.example", domain_status: "active" },
    { domain: "b.example", domain_status: "active" },
  ],
  poolLoaded: true,
});
assert.equal(over.state, "over_capacity");
assert.equal(over.available, 0);

const alias = deriveDomainLicenseCapacity({
  included: 1,
  purchasedAdditional: 0,
  domains: [
    { domain: "example.com", domain_status: "active" },
    { domain: "www.example.com", domain_status: "active" },
  ],
  poolLoaded: true,
});
assert.equal(alias.used, 1);
assert.equal(alias.available, 0);
assert.ok(alias.notes.includes("alias_collapsed"));

// Plan used_domains must not undo alias collapse when org rows are present.
const ignoreInflatedRegistered = deriveDomainLicenseCapacity({
  included: 1,
  purchasedAdditional: 0,
  domains: [
    { domain: "example.com", domain_status: "active" },
    { domain: "www.example.com", domain_status: "active" },
  ],
  registeredSiteCount: 2,
  poolLoaded: true,
});
assert.equal(ignoreInflatedRegistered.used, 1);
assert.equal(ignoreInflatedRegistered.available, 0);

const fallbackRegistered = deriveDomainLicenseCapacity({
  included: 2,
  purchasedAdditional: 0,
  domains: [],
  registeredSiteCount: 2,
  poolLoaded: true,
});
assert.equal(fallbackRegistered.used, 2);
assert.equal(fallbackRegistered.available, 0);

console.log("capacity.test.ts: ok");
