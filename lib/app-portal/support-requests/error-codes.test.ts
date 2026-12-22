import assert from "node:assert/strict";
import { classifySupportRpcError, supportRpcHttpStatus } from "./error-codes";

assert.equal(classifySupportRpcError("Active subscription required"), "read_failed");
assert.equal(classifySupportRpcError("support_customer_link_missing"), "customer_link_missing");
assert.equal(classifySupportRpcError("support_organization_selection_required"), "organization_selection_required");
assert.equal(classifySupportRpcError("Could not find the function"), "contract_missing");
assert.equal(classifySupportRpcError("APP portal access denied"), "permission_denied");
assert.equal(supportRpcHttpStatus("update_failed"), 400);
assert.equal(supportRpcHttpStatus("reopen_failed"), 400);
assert.equal(supportRpcHttpStatus("reopen_reason_required"), 400);
console.log("support error-codes pass");
