import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  getSupportEmailTransportGateState,
  sendSupportTransactionalEmail,
} from "./email-transport";
import {
  createSupportGuestReplyToken,
  hashSupportGuestReplyToken,
  inspectSupportGuestReplyToken,
  normalizeSupportGuestReplyLocale,
  normalizeSupportRecipientEmail,
  supportGuestMustNotAutoLinkAccount,
} from "./guest-reply-token";

async function main() {
  const gates = getSupportEmailTransportGateState();
  assert.equal(gates.transportEnabled, false);
  assert.equal(gates.deliveryLive, false);

  const blocked = await sendSupportTransactionalEmail({
    templateKey: "public-reply-to-customer",
    ticketId: "00000000-0000-4000-8000-000000000001",
    ticketNumber: "SUP-TEST",
    recipientEmail: "guest@example.com",
    idempotencyKey: "idem-1",
    includeGuestReplyToken: true,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.deliveryStatus, "blocked_gate_off");
  assert.equal(blocked.emailStatus, "not_sent");
  assert.equal(blocked.providerMessageId, null);
  assert.ok(blocked.guestReplyPath?.startsWith("/support/guest-reply/"));
  assert.ok(blocked.guestTokenRecord?.tokenHash);

  const bad = await sendSupportTransactionalEmail({
    templateKey: "case-created-to-customer",
    ticketId: "00000000-0000-4000-8000-000000000001",
    ticketNumber: "SUP-TEST",
    recipientEmail: "not-an-email",
    idempotencyKey: "idem-2",
  });
  assert.equal(bad.reason, "invalid_recipient");

  const token = createSupportGuestReplyToken();
  const hash = hashSupportGuestReplyToken(token);
  const now = new Date("2026-11-28T12:00:00.000Z");
  const ok = inspectSupportGuestReplyToken({
    presentedToken: token,
    stored: {
      tokenHash: hash,
      ticketId: "t1",
      recipientEmailNormalized: "guest@example.com",
      createdAtIso: now.toISOString(),
      expiresAtIso: "2026-12-01T12:00:00.000Z",
    },
    now,
  });
  assert.deepEqual(ok, { ok: true });

  const expired = inspectSupportGuestReplyToken({
    presentedToken: token,
    stored: {
      tokenHash: hash,
      ticketId: "t1",
      recipientEmailNormalized: "guest@example.com",
      createdAtIso: now.toISOString(),
      expiresAtIso: "2026-11-27T12:00:00.000Z",
    },
    now,
  });
  assert.equal(expired.ok, false);

  assert.equal(normalizeSupportRecipientEmail("  A@Example.COM "), "a@example.com");
  assert.equal(normalizeSupportGuestReplyLocale(" NB-no "), "nb-no");
  assert.equal(normalizeSupportGuestReplyLocale("de"), "de");
  assert.equal(normalizeSupportGuestReplyLocale("not a locale"), null);
  assert.equal(supportGuestMustNotAutoLinkAccount(), true);

  const transportSource = readFileSync(
    join(process.cwd(), "lib/platform-portal/support-center/email-transport.ts"),
    "utf8",
  );
  assert.match(transportSource, /resolveSupportEmailCopyLocale\(request\.locale\)/);
  assert.doesNotMatch(transportSource, /request\.locale : "en"/);
  assert.doesNotMatch(transportSource, /: "en"/);

  console.log("email-transport.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
