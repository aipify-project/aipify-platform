import assert from "node:assert/strict";
import { parsePlatformLegalIdentityWriteInput } from "./customer-legal-identity-write";

const customerId = "32d748eb-9a66-4174-a416-18a813610d3e";

assert.equal(
  parsePlatformLegalIdentityWriteInput(customerId, {
    confirmation: true,
    legalName: "Example Org AS",
    organizationNumber: "123456789",
    countryCode: "NO",
    internalReason: "Correct legal identity",
    idempotencyKey: "pli-test-key",
  }).ok,
  true,
);

assert.equal(
  parsePlatformLegalIdentityWriteInput(customerId, {
    confirmation: true,
    legalName: "Example Org Ltd",
    organizationNumber: "AB-123",
    countryCode: "SE",
    internalReason: "Correct legal identity",
    idempotencyKey: "pli-test-key",
  }).ok,
  true,
);

assert.equal(
  parsePlatformLegalIdentityWriteInput(customerId, {
    confirmation: false,
    legalName: "Example Org AS",
    internalReason: "Correct legal identity",
    idempotencyKey: "pli-test-key",
  }).ok,
  false,
);

console.log("customer-legal-identity-write.test.ts: ok");
