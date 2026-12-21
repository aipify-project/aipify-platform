import assert from "node:assert/strict";
import test from "node:test";
import {
  academyExamPassed,
  academyRequiredCorrectCount,
  parseAcademyPassMark,
  validateAcademyExamRules,
} from "./exam-rules";

test("0 percent is an explicit valid pass mark", () => {
  assert.equal(parseAcademyPassMark(0), 0);
  assert.equal(parseAcademyPassMark("0"), 0);
  assert.equal(validateAcademyExamRules({ questionCount: 3, passMark: 0 }).ok, true);
});

test("pass mark rejects missing, negative, and over 100 values", () => {
  assert.equal(validateAcademyExamRules({ questionCount: 5, passMark: "" }).ok, false);
  assert.equal(validateAcademyExamRules({ questionCount: 5, passMark: -1 }).ok, false);
  assert.equal(validateAcademyExamRules({ questionCount: 5, passMark: 101 }).ok, false);
  assert.equal(validateAcademyExamRules({ questionCount: 0, passMark: 60 }).ok, false);
});

test("required correct count uses ceil and allows zero", () => {
  assert.equal(academyRequiredCorrectCount(3, 0), 0);
  assert.equal(academyRequiredCorrectCount(5, 60), 3);
  assert.equal(academyRequiredCorrectCount(20, 80), 16);
  assert.equal(academyRequiredCorrectCount(50, 90), 45);
  assert.equal(academyRequiredCorrectCount(10, 100), 10);
});

test("0 percent requires a completed test and does not pass an empty submission", () => {
  assert.equal(
    academyExamPassed({ correct: 0, questionCount: 3, passMark: 0, answeredCount: 0 }),
    false,
  );
  assert.equal(
    academyExamPassed({ correct: 0, questionCount: 3, passMark: 0, answeredCount: 3 }),
    true,
  );
});

test("publish requires a sufficient question bank", () => {
  const result = validateAcademyExamRules(
    { questionCount: 5, passMark: 60 },
    { bankSize: 4, requireBank: true },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, "bank_too_small");
});
