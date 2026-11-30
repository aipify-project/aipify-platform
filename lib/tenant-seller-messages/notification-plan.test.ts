import assert from "node:assert/strict";
import {
  planTenantSellerMessageNotifications,
  resolveTenantSellerNoticeLocale,
} from "./notification-plan";

const recipient = {
  userId: "user-1",
  programId: "prog-1",
  ownerTenantId: "tenant-1",
  status: "active",
  preferredLocale: "nb-NO",
  soundEnabled: true,
};

assert.equal(
  resolveTenantSellerNoticeLocale({
    ...recipient,
    preferredLocale: null,
    organizationDefaultLanguage: "sv",
  }),
  "sv",
);

const emailBlocked = planTenantSellerMessageNotifications({
  event: "message_received",
  messageId: "msg-1",
  programId: "prog-1",
  ownerTenantId: "tenant-1",
  recipients: [recipient],
  emailRequested: true,
});
assert.deepEqual(emailBlocked, { ok: false, reason: "email_not_authorized" });

const massBlocked = planTenantSellerMessageNotifications({
  event: "message_received",
  messageId: "msg-1",
  programId: "prog-1",
  ownerTenantId: "tenant-1",
  recipients: [recipient],
  massSend: true,
});
assert.deepEqual(massBlocked, { ok: false, reason: "mass_send_forbidden" });

const planned = planTenantSellerMessageNotifications({
  event: "message_received",
  messageId: "msg-1",
  programId: "prog-1",
  ownerTenantId: "tenant-1",
  recipients: [
    recipient,
    { ...recipient, userId: "user-2", status: "suspended" },
    { ...recipient, userId: "user-3", programId: "other" },
    { ...recipient, userId: "user-4", ownerTenantId: "other-tenant" },
  ],
});
assert.equal(planned.ok, true);
if (planned.ok) {
  assert.equal(planned.notices.length, 1);
  assert.equal(planned.notices[0]?.locale, "no");
  assert.equal(planned.notices[0]?.email, false);
  assert.equal(planned.notices[0]?.sound, true);
  assert.match(planned.notices[0]?.deepLinkPath ?? "", /prog-1/);
}

const replay = planTenantSellerMessageNotifications({
  event: "message_received",
  messageId: "msg-1",
  programId: "prog-1",
  ownerTenantId: "tenant-1",
  recipients: [recipient],
  alreadyDeliveredKeys: ["tcm:message_received:tenant-1:prog-1:msg-1:user-1"],
});
assert.equal(replay.ok, true);
if (replay.ok) assert.equal(replay.notices.length, 0);
