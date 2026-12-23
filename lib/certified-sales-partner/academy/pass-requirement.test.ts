import assert from "node:assert/strict";
import test from "node:test";
import { academyPassRequirementFromLockedRule } from "./pass-requirement";

test("locked Web snapshot 15 questions at 80 percent requires 12 correct", () => {
  assert.deepEqual(
    academyPassRequirementFromLockedRule({
      lockedPassScore: 80,
      lockedExamQuestionCount: 15,
    }),
    { passCorrect: 12, total: 15, pct: 80, source: "session_snapshot" },
  );
});

test("explicit locked 0 percent stays a valid requirement, not unknown", () => {
  assert.deepEqual(
    academyPassRequirementFromLockedRule({
      lockedPassScore: 0,
      lockedExamQuestionCount: 15,
    }),
    { passCorrect: 0, total: 15, pct: 0, source: "session_snapshot" },
  );
});

test("missing snapshot stays unknown and is not treated as not recorded zero", () => {
  assert.equal(
    academyPassRequirementFromLockedRule({
      lockedPassScore: null,
      lockedExamQuestionCount: null,
    }),
    null,
  );
  assert.equal(
    academyPassRequirementFromLockedRule({
      lockedPassScore: 80,
      lockedExamQuestionCount: 0,
    }),
    null,
  );
});
