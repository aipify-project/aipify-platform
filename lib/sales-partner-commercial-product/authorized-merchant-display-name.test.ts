import assert from "node:assert/strict";
import { resolveAuthorizedMerchantDisplayName } from "./authorized-merchant-display-name";

assert.equal(
  resolveAuthorizedMerchantDisplayName({
    brandingName: "  Merchant Co  ",
    workspaceName: "Workspace",
    licensedTo: "Licensed",
  }),
  "Merchant Co",
);
assert.equal(
  resolveAuthorizedMerchantDisplayName({
    brandingName: "  ",
    workspaceName: "Workspace Org",
    licensedTo: "Licensed",
  }),
  "Workspace Org",
);
assert.equal(
  resolveAuthorizedMerchantDisplayName({
    brandingName: null,
    workspaceName: null,
    licensedTo: "Licensed Name",
  }),
  "Licensed Name",
);
assert.equal(
  resolveAuthorizedMerchantDisplayName({
    brandingName: "",
    workspaceName: "",
    licensedTo: "",
  }),
  null,
);

console.log("authorized-merchant-display-name.test.ts: ok");
