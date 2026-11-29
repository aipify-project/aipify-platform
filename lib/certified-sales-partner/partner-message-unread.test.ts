import assert from "node:assert/strict";
import test from "node:test";
import {
  parsePartnerMessageUnreadDto,
  partnerMessageUnreadBadgeCount,
} from "./partner-message-unread";

test("parse proven unread payload", () => {
  const dto = parsePartnerMessageUnreadDto({
    found: true,
    backend_ready: true,
    unread_count: 3,
    partner_id: "p1",
  });
  assert.deepEqual(dto, {
    found: true,
    backend_ready: true,
    unread_count: 3,
    partner_id: "p1",
    scope: undefined,
  });
  assert.equal(partnerMessageUnreadBadgeCount(dto), 3);
});

test("proven zero is not a red badge but is not unavailable", () => {
  const dto = parsePartnerMessageUnreadDto({
    found: true,
    backend_ready: true,
    unread_count: 0,
  });
  assert.equal(partnerMessageUnreadBadgeCount(dto), 0);
});

test("unavailable must not invent zero badge", () => {
  assert.equal(partnerMessageUnreadBadgeCount(null), null);
  assert.equal(
    partnerMessageUnreadBadgeCount(
      parsePartnerMessageUnreadDto({ found: false, backend_ready: false, error: "rpc_missing" }),
    ),
    null,
  );
  assert.equal(
    partnerMessageUnreadBadgeCount(
      parsePartnerMessageUnreadDto({ found: false, backend_ready: true, error: "partner_not_active" }),
    ),
    null,
  );
});

test("rejects invalid counts", () => {
  assert.equal(
    parsePartnerMessageUnreadDto({ found: true, backend_ready: true, unread_count: -1 }),
    null,
  );
  assert.equal(
    parsePartnerMessageUnreadDto({ found: true, backend_ready: true, unread_count: "x" }),
    null,
  );
});
