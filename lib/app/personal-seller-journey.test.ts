import assert from "node:assert/strict";
import { resolvePersonalSellerJourney } from "./personal-seller-journey";
import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";

function profile(
  overrides: Partial<PublicSellerCanonicalProfile> = {},
): PublicSellerCanonicalProfile {
  return {
    profileId: "profile-1",
    authUserId: "user-1",
    organizationId: "org-1",
    fullName: "Ada Lovelace",
    country: "NO",
    companyName: "Recruiting Company",
    applicationReference: "SEL-ABCDEF12",
    registrationNumber: null,
    address: null,
    phone: null,
    website: null,
    salesBackground: null,
    gender: null,
    partnerStatus: "approved",
    certificationStatus: "pending",
    primaryLinkSlug: null,
    customerStatus: "active",
    customerMarkedRemoved: false,
    trainingProgressPct: 0,
    ...overrides,
  };
}

assert.equal(resolvePersonalSellerJourney(null).stage, "none");
assert.equal(
  resolvePersonalSellerJourney(profile({ partnerStatus: "certification_required" })).stage,
  "pending",
);
assert.equal(resolvePersonalSellerJourney(profile()).stage, "approved_training");
assert.equal(
  resolvePersonalSellerJourney(profile({ partnerStatus: "in_academy" })).stage,
  "approved_training",
);
assert.equal(
  resolvePersonalSellerJourney(profile({ certificationStatus: "passed" })).stage,
  "certified",
);
assert.equal(
  resolvePersonalSellerJourney(profile({ partnerStatus: "suspended" })).stage,
  "blocked",
);
assert.equal(resolvePersonalSellerJourney(profile()).salesRightsOpen, false);

console.log("personal-seller-journey.test.ts: all assertions passed");
