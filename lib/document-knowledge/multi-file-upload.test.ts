import assert from "node:assert/strict";
import test from "node:test";
import {
  documentFileTypeFromName,
  isAllowedDocumentFileType,
  prepareDocumentUpload,
  sanitizeDocumentFileName,
} from "./multi-file-upload";

test("document upload allowlist and filename sanitization", () => {
  assert.equal(documentFileTypeFromName("Policy.PDF"), "pdf");
  assert.equal(documentFileTypeFromName("notes.exe"), null);
  assert.equal(isAllowedDocumentFileType("csv"), true);
  assert.equal(sanitizeDocumentFileName("../secret/faq.csv"), "..secretfaq.csv");
});

test("text documents extract a bounded description", async () => {
  const file = new File(["Approved leave policy for employees."], "leave-policy.txt", {
    type: "text/plain",
  });
  const prepared = await prepareDocumentUpload(file);
  assert.equal(prepared.ok, true);
  if (prepared.ok) {
    assert.equal(prepared.fileType, "txt");
    assert.equal(prepared.description.includes("leave policy"), true);
  }
});

test("rejects files whose bytes do not match the declared type", async () => {
  const file = new File(["not a pdf"], "handbook.pdf", { type: "application/pdf" });
  const prepared = await prepareDocumentUpload(file);
  assert.equal(prepared.ok, false);
  if (!prepared.ok) assert.equal(prepared.reason, "unsupported");
});
