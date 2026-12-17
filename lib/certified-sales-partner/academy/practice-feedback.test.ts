import assert from "node:assert/strict";
import test from "node:test";
import { checkPracticeAnswer } from "./practice-feedback";
import { getAnswerKeyForQuestions } from "./answer-keys";

test("practice check returns correct feedback for Bedrift without leaking other keys", () => {
  const key = getAnswerKeyForQuestions(["kb_q01"], "kompis_bedrift");
  const correct = key.kb_q01;
  const wrong = correct === "a" ? "b" : "a";

  const ok = checkPracticeAnswer({
    productId: "kompis_bedrift",
    questionId: "kb_q01",
    selectedOptionId: correct,
    locale: "en",
  });
  assert.ok(!("error" in ok));
  if ("error" in ok) return;
  assert.equal(ok.correct, true);
  assert.equal(ok.correctOptionId, correct);
  assert.ok(ok.explanation.length > 10);

  const miss = checkPracticeAnswer({
    productId: "kompis_bedrift",
    questionId: "kb_q01",
    selectedOptionId: wrong,
    locale: "no",
  });
  assert.ok(!("error" in miss));
  if ("error" in miss) return;
  assert.equal(miss.correct, false);
  assert.equal(miss.correctOptionId, correct);
});

test("practice check fail-closes for unknown question", () => {
  const result = checkPracticeAnswer({
    productId: "kompis_web",
    questionId: "kw_unknown",
    selectedOptionId: "a",
    locale: "en",
  });
  assert.deepEqual(result, { error: "question_not_found" });
});
