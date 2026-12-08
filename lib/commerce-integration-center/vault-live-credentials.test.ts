import assert from "node:assert/strict";
import { expectedVaultProviderKey } from "./adapters/live-credentials";

assert.equal(expectedVaultProviderKey("shopify"), "shopify");
assert.equal(expectedVaultProviderKey("woocommerce"), "woocommerce");
assert.equal(expectedVaultProviderKey("wordpress"), null);
assert.equal(expectedVaultProviderKey("stripe"), null);

console.log("commerce-integration-center vault-live-credentials: ok");
