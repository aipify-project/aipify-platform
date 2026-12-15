import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAccountProfileCompletion,
  organizationNumberRequired,
  resolveAccountRelationshipKind,
  requiredFieldsForProfile,
} from "./completion";
import type { AccountProfileView } from "./types";

function field(value: string | null) {
  return { value, source: "unavailable" as const, editable: false as const };
}

const baseView = {
  fullName: field(null),
  phone: field(null),
  hasCompanyDetails: false,
  companyReadUnavailable: false,
  relationship: {
    workspaceName: field(null),
    planName: field(null),
    license: null,
    licenseSource: "unavailable" as const,
    customerReference: field(null),
    referenceHidden: false,
    officialCustomerNumber: field(null),
    registeredAt: field(null),
    updatedAt: field(null),
  },
} satisfies Pick<
  AccountProfileView,
  "fullName" | "phone" | "hasCompanyDetails" | "companyReadUnavailable" | "relationship"
>;

test("seller-only is not treated as a failed Business subscription", () => {
  assert.equal(
    resolveAccountRelationshipKind({
      sellerAuthorized: true,
      hasCompanyDetails: false,
      license: null,
    }),
    "seller_only",
  );
});

test("NO company accounts require organization number", () => {
  assert.equal(organizationNumberRequired("NO"), true);
  assert.equal(organizationNumberRequired("US"), false);
  const required = requiredFieldsForProfile({
    relationshipKind: "customer_organization",
    country: "NO",
    includeCompany: true,
  });
  assert.ok(required.includes("organizationNumber"));
});

test("incomplete profiles stay company-editable until verified", () => {
  const model = buildAccountProfileCompletion({
    view: { ...baseView, fullName: field("Ada") },
    company: {
      readState: "ready",
      legalName: null,
      organizationNumber: null,
      website: null,
      phone: null,
      street: null,
      postalCode: null,
      city: null,
      country: "NO",
      invoiceStreet: null,
      invoicePostalCode: null,
      invoiceCity: null,
      invoiceCountry: null,
      invoiceSameAsCompany: false,
      verificationStatus: "pending",
      updatedAt: null,
    },
    sellerAuthorized: false,
  });
  assert.equal(model.status, "draft");
  assert.equal(model.companyEditable, true);
  assert.ok(model.missingRequired.includes("legalName"));
});

test("verified company identity locks legal fields", () => {
  const model = buildAccountProfileCompletion({
    view: {
      ...baseView,
      fullName: field("Ada"),
      hasCompanyDetails: true,
      relationship: { ...baseView.relationship, license: "active" },
    },
    company: {
      readState: "ready",
      legalName: "Example AS",
      organizationNumber: "123456789",
      website: "https://example.com",
      phone: "+4712345678",
      street: "Gate 1",
      postalCode: "0150",
      city: "Oslo",
      country: "NO",
      invoiceStreet: null,
      invoicePostalCode: null,
      invoiceCity: null,
      invoiceCountry: null,
      invoiceSameAsCompany: true,
      verificationStatus: "verified",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    sellerAuthorized: false,
  });
  assert.equal(model.status, "locked");
  assert.equal(model.companyEditable, false);
});

console.log("account-profile completion.test.ts: ok");
