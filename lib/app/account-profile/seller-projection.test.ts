import assert from "node:assert/strict";
import { mergeSellerCompanyProjection } from "./seller-projection";
import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";

const seller: PublicSellerCanonicalProfile = {
  profileId: "profile-1",
  authUserId: "user-1",
  organizationId: "customer-1",
  fullName: "Applicant",
  country: "NO",
  companyName: "Submitted Company",
  applicationReference: "SEL-ABCDEF12",
  registrationNumber: "999999999",
  address: "Company Street 1",
  phone: "+4712345678",
  website: null,
  salesBackground: null,
  gender: null,
  partnerStatus: "certification_required",
  certificationStatus: "pending",
  primaryLinkSlug: null,
  customerStatus: "active",
  customerMarkedRemoved: false,
  trainingProgressPct: null,
};

const empty = mergeSellerCompanyProjection(null, seller);
assert.equal(empty.submittedNotVerified, true);
assert.equal(empty.company?.legalName, "Submitted Company");
assert.equal(empty.company?.organizationNumber, "999999999");
assert.equal(empty.company?.street, "Company Street 1");
assert.equal(empty.company?.country, "NO");

const existing = mergeSellerCompanyProjection(
  {
    readState: "ready",
    legalName: "Verified Company",
    organizationNumber: "111111111",
    website: "https://company.example",
    phone: "+4711111111",
    street: "Verified Street 2",
    postalCode: "0001",
    city: "Oslo",
    country: "NO",
    invoiceStreet: null,
    invoicePostalCode: null,
    invoiceCity: null,
    invoiceCountry: null,
    invoiceSameAsCompany: false,
  },
  seller,
);
assert.equal(existing.submittedNotVerified, false);
assert.equal(existing.company?.legalName, "Verified Company");
assert.equal(existing.company?.street, "Verified Street 2");
assert.equal(existing.company?.phone, "+4711111111");

const none = mergeSellerCompanyProjection(null, null);
assert.equal(none.company, null);
assert.equal(none.submittedNotVerified, false);

console.log("seller-projection.test.ts: ok");
