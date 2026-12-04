import assert from "node:assert/strict";
import { buildSetupProgress } from "./setup-progress";

const onlyRecruitmentKnown = buildSetupProgress({
  requiredCompletions: [true, null, null, null, null],
});
assert.equal(onlyRecruitmentKnown.completed, 1);
assert.equal(onlyRecruitmentKnown.required, 5);
assert.equal(onlyRecruitmentKnown.labelParts.completed, 1);
assert.equal(onlyRecruitmentKnown.labelParts.required, 5);

const none = buildSetupProgress({
  requiredCompletions: [false, null, null, null, null],
});
assert.equal(none.completed, 0);
assert.equal(none.required, 5);

const two = buildSetupProgress({
  requiredCompletions: [true, true, false, null, null],
});
assert.equal(two.completed, 2);
assert.equal(two.required, 5);

console.log("setup-progress.test.ts: ok");
