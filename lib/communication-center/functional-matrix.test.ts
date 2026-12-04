import assert from "node:assert/strict";
import {
  COMMUNICATION_CENTER_FUNCTIONAL_MATRIX,
  listCommunicationCenterFunctionalMatrix,
} from "./functional-matrix";

assert.ok(listCommunicationCenterFunctionalMatrix().length >= 10);
assert.ok(COMMUNICATION_CENTER_FUNCTIONAL_MATRIX.some((r) => r.id === "P0-unread-sql"));
assert.ok(
  COMMUNICATION_CENTER_FUNCTIONAL_MATRIX.every((r) => r.status !== "code_live" || r.evidence),
);
const unread = COMMUNICATION_CENTER_FUNCTIONAL_MATRIX.find((r) => r.id === "P0-unread-sql");
assert.equal(unread?.status, "code_live");
const groups = COMMUNICATION_CENTER_FUNCTIONAL_MATRIX.find((r) => r.id === "D12");
assert.equal(groups?.status, "yes_gated");
console.log("functional-matrix.test.ts: ok");
