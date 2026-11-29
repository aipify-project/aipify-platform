import assert from "node:assert/strict";
import {
  isTenantSellerDelivered,
  isTenantSellerMessagesCoreApplied,
  parseTenantSellerDeliveryState,
  parseTenantSellerMessageFolder,
  TENANT_SELLER_MESSAGES_CORE_APPLIED,
  TENANT_SELLER_MESSAGES_PLANE,
} from "./contract";

assert.equal(TENANT_SELLER_MESSAGES_PLANE, "tenant_commercial");
assert.equal(TENANT_SELLER_MESSAGES_CORE_APPLIED, false);
assert.equal(isTenantSellerMessagesCoreApplied(), false);
assert.equal(parseTenantSellerMessageFolder("inbox"), "inbox");
assert.equal(parseTenantSellerMessageFolder("nope"), null);
assert.equal(parseTenantSellerDeliveryState("recorded"), "recorded");
assert.equal(isTenantSellerDelivered("recorded"), false);
assert.equal(isTenantSellerDelivered("delivered"), true);

console.log("tenant-seller-messages/contract.test.ts: ok");
