import assert from "node:assert/strict";
import {
  assertCommunicationAttachmentAllowed,
  buildCommunicationAttachmentObjectPath,
  COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED,
  mayIssueCommunicationAttachmentDownload,
  parseCommunicationAttachmentScanState,
  sanitizeCommunicationAttachmentFilename,
} from "./secure-attachments";

assert.equal(COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED, false);
assert.equal(
  assertCommunicationAttachmentAllowed({
    mime: "application/pdf",
    bytes: 100,
    filename: "a.pdf",
  }).ok,
  false,
);
assert.equal(sanitizeCommunicationAttachmentFilename("../../x.exe"), "x.exe");
assert.equal(mayIssueCommunicationAttachmentDownload("clean"), true);
assert.equal(mayIssueCommunicationAttachmentDownload("pending"), false);
assert.equal(mayIssueCommunicationAttachmentDownload("infected"), false);
assert.equal(parseCommunicationAttachmentScanState("quarantined"), "quarantined");
assert.equal(
  buildCommunicationAttachmentObjectPath({
    companyId: "c1",
    parentId: "p1",
    attachmentId: "a1",
    filename: "doc.pdf",
  }),
  "c1/p1/a1_doc.pdf",
);

console.log("secure-attachments.test.ts: ok");
