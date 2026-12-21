import assert from "node:assert/strict";
import test from "node:test";
import { issuedAcademyExamQuestionCount } from "./issued-exam-count";

test("stored exam size wins when the live bank can support it", () => {
  assert.equal(
    issuedAcademyExamQuestionCount({ productKey: "kompis_bedrift", storedCount: 12, bankCount: 20 }),
    12,
  );
});

test("Kompis Web uses the live 15-from-bank rule when stored count is empty", () => {
  assert.equal(
    issuedAcademyExamQuestionCount({ productKey: "kompis_web", storedCount: 0, bankCount: 25 }),
    15,
  );
});

test("other families use the live bank when stored count is empty", () => {
  assert.equal(
    issuedAcademyExamQuestionCount({ productKey: "sales_partner", storedCount: 0, bankCount: 20 }),
    20,
  );
});

test("empty bank does not invent an exam size", () => {
  assert.equal(
    issuedAcademyExamQuestionCount({ productKey: "kompis_web", storedCount: 0, bankCount: 0 }),
    0,
  );
});
