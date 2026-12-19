import assert from "node:assert/strict";
import test from "node:test";
import {
  corePositionToLocalQuestionId,
  corePositionToLocalQuestionIdForProduct,
  localQuestionIdToCorePosition,
  parseIssuedPositions,
  toCoreAnswersByPosition,
} from "./core-mapping";

test("local id ↔ Core position", () => {
  assert.equal(localQuestionIdToCorePosition("kw_q01"), 1);
  assert.equal(localQuestionIdToCorePosition("kw_q25"), 25);
  assert.equal(localQuestionIdToCorePosition("kb_q20"), 20);
  assert.equal(localQuestionIdToCorePosition("sp_q01"), 1);
  assert.equal(localQuestionIdToCorePosition("other"), null);
  assert.equal(corePositionToLocalQuestionId(7), "kw_q07");
  assert.equal(corePositionToLocalQuestionIdForProduct("kompis_bedrift", 7), "kb_q07");
  assert.equal(corePositionToLocalQuestionIdForProduct("sales_partner", 1), "sp_q01");
  assert.equal(corePositionToLocalQuestionId(0), null);
  assert.equal(corePositionToLocalQuestionId(1.5), null);
  assert.deepEqual(parseIssuedPositions(["1", 2, "x"]), [1, 2]);
});

test("answers are re-keyed by position; unmapped ids dropped", () => {
  assert.deepEqual(toCoreAnswersByPosition(new Map([["kw_q03", "b"], ["kb_q02", "c"], ["x", "a"]])), {
    "3": "b",
    "2": "c",
  });
});
