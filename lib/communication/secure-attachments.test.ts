import assert from "node:assert/strict";
import {
  assertCommunicationAttachmentAllowed,
  COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED,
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

console.log("secure-attachments.test.ts: ok");
