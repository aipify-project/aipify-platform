import assert from "node:assert/strict";
import { getSharedEmailTransportReadiness } from "./transport-readiness";
import { isOwnerResendDnsAndKeyEvidenceComplete } from "./owner-verification-evidence";

assert.equal(isOwnerResendDnsAndKeyEvidenceComplete(), true);

const snap = getSharedEmailTransportReadiness();
assert.equal(snap.ownerEvidenceComplete, true);
assert.equal(snap.transportMasterAllowed, true);
assert.equal(snap.sampleOutboxState, "held");
assert.equal(snap.sampleOutboxGateReason, undefined);
assert.equal(snap.senderFrom, "Aipify Group AS <partners@aipify.ai>");
assert.equal(snap.recruitTrackPath, "/r/email-salepartner");
assert.equal(snap.allowlistedEvents.length, 6);
assert.equal(snap.footerLocalesSmoke.length, 7);
assert.ok(snap.footerLocalesSmoke.every((s) => s.endsWith(":neutral")));
assert.ok(!snap.remainingOwnerTokens.includes("YES_V22_SHARED_SYSTEM_EMAIL_TRANSPORT"));
assert.ok(snap.remainingOwnerTokens.includes("YES_V22_BOUNDED_TEST_SEND:<exact-recipient>"));
assert.equal(snap.flags.AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED, false);
assert.equal(snap.flags.BOUNDED_TEST_SEND_ACTIVATED, false);

console.log("transport-readiness.test.ts: ok");
