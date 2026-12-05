import assert from "node:assert/strict";
import {
  buildInternalAipifyIdentityTrace,
  isInternalAipifyOrganizationCandidate,
} from "./internal-aipify-identity";

assert.equal(
  isInternalAipifyOrganizationCandidate({ companyCode: "AIP-000003" }),
  false,
);
assert.equal(
  isInternalAipifyOrganizationCandidate({ isPlatform: true }),
  true,
);

const missing = buildInternalAipifyIdentityTrace({});
assert.equal(missing.status, "missing");
assert.equal(missing.requiresOwnerYesForProvisioning, true);

const partial = buildInternalAipifyIdentityTrace({
  isPlatform: true,
  organizationId: "org-1",
  organizationSlug: "aipify",
});
assert.equal(partial.status, "partial");
assert.equal(partial.requiresOwnerYesForProvisioning, true);
assert.equal(partial.contexts.platformAdmin, "available");

console.log("internal-aipify-identity.test.ts: ok");
