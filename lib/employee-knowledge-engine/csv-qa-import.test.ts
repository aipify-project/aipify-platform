import assert from "node:assert/strict";
import test from "node:test";
import { parseEmployeeKnowledgeCsvFiles } from "./csv-qa-import";

test("parses quoted multiline FAQ CSV and flags empty answers", () => {
  const [parsed] = parseEmployeeKnowledgeCsvFiles([
    {
      name: "faq.csv",
      text: 'question,answer,category\n"How do we invoice?","Use the finance checklist, then save.",policies\nMissing answer,,policies\n',
    },
  ]);
  assert.equal(parsed?.error, null);
  assert.equal(parsed?.rows.length, 2);
  assert.equal(parsed?.rows[0]?.question, "How do we invoice?");
  assert.equal(parsed?.rows[0]?.answer.includes("finance checklist"), true);
  assert.deepEqual(parsed?.rows[1]?.issues, ["missing_answer"]);
});

test("rejects CSV without question and answer headers", () => {
  const [parsed] = parseEmployeeKnowledgeCsvFiles([
    { name: "bad.csv", text: "title,body\nHello,World\n" },
  ]);
  assert.equal(parsed?.error, "missing_question_answer_headers");
});
