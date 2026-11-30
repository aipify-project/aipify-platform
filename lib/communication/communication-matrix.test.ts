import assert from "node:assert/strict";
import {
  COMMUNICATION_MATRIX,
  communicationMatrixDirections,
} from "./communication-matrix";

assert.deepEqual(communicationMatrixDirections(), ["A", "B", "C", "D", "E", "F"]);
assert.equal(COMMUNICATION_MATRIX.length, 6);
assert.ok(COMMUNICATION_MATRIX.every((r) => r.isolationNote.length > 0));
assert.ok(COMMUNICATION_MATRIX.some((r) => r.direction === "F"));

console.log("communication-matrix.test.ts: ok");
