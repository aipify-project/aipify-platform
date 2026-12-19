import assert from "node:assert/strict";
import {
  classifyCustomerSuccessRecord,
  classifyCustomerSuspension,
  isOperatingCustomerSuccessRecord,
} from "./customer-success-classification";

assert.equal(
  classifyCustomerSuccessRecord({
    customerKey: "acme-as",
    companyName: "Acme AS",
    organizationNumber: "123456789",
    primaryDomain: "acme.example",
  }),
  "real",
);

assert.equal(
  classifyCustomerSuccessRecord({
    customerKey: "synthetic-demo",
    companyName: "Layout testing org",
    organizationNumber: null,
    primaryDomain: "demo.example.com",
  }),
  "test",
);

assert.equal(
  classifyCustomerSuccessRecord({
    customerKey: "internal-staff",
    companyName: "Aipify Group internal",
    organizationNumber: null,
    primaryDomain: null,
  }),
  "internal",
);

assert.equal(
  classifyCustomerSuccessRecord({
    customerKey: "mystery",
    companyName: "Mystery",
    organizationNumber: null,
    primaryDomain: null,
  }),
  "unclassified",
);

assert.equal(
  classifyCustomerSuccessRecord({
    customerKey: "fixture-org",
    companyName: "[removed] Fixture Org",
    organizationNumber: null,
    primaryDomain: null,
    lifecycleStatus: "cancelled",
  }),
  "test",
);

assert.equal(
  isOperatingCustomerSuccessRecord({
    customerKey: "acme-as",
    companyName: "Acme AS",
    organizationNumber: "123456789",
    lifecycleStatus: "active",
  }),
  true,
);

assert.equal(
  isOperatingCustomerSuccessRecord({
    customerKey: "internal-website-staging",
    companyName: "Internal website staging",
    lifecycleStatus: "active",
  }),
  false,
);

assert.equal(
  classifyCustomerSuspension({
    lifecycleStatus: "suspended",
    agreementStatus: "active",
    reasonCodes: [],
  }),
  "customer_suspended",
);

assert.equal(
  classifyCustomerSuspension({
    lifecycleStatus: "active",
    agreementStatus: "active",
    reasonCodes: ["agreement_active"],
  }),
  "not_suspended",
);

assert.equal(
  classifyCustomerSuspension({
    lifecycleStatus: null,
    agreementStatus: null,
    reasonCodes: ["agreement_suspended"],
  }),
  "customer_suspended",
);

console.log("customer-success-classification.test.ts: ok");
