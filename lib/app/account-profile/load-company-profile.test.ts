import assert from "node:assert/strict";
import test from "node:test";
import { mergeAccountCompanyIdentity } from "./company-profile-identity";

test("company profile fills organization number and country from the same Core customer record", () => {
  const identity = mergeAccountCompanyIdentity({
    customerCompanyName: "Example Merchant AS",
    customerOrganizationNumber: "999999999",
    customerCountry: "NO",
  });

  assert.equal(identity.legalName, "Example Merchant AS");
  assert.equal(identity.organizationNumber, "999999999");
  assert.equal(identity.country, "NO");
});

test("company profile keeps registration values when they are already present", () => {
  const identity = mergeAccountCompanyIdentity({
    registrationCompanyName: "Registered Merchant AS",
    registrationOrganizationNumber: "111111111",
    registrationCountry: "SE",
    customerCompanyName: "Customer Merchant AS",
    customerOrganizationNumber: "222222222",
    customerCountry: "NO",
  });

  assert.equal(identity.legalName, "Registered Merchant AS");
  assert.equal(identity.organizationNumber, "111111111");
  assert.equal(identity.country, "SE");
});
