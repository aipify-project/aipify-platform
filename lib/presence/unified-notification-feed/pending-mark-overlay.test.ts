import assert from "node:assert/strict";
import { applyPendingMarkReadOverlay } from "./pending-mark-overlay";
import type { PresenceNotification } from "@/lib/presence/notification-state";

const sample = (overrides: Partial<PresenceNotification> = {}): PresenceNotification => ({
  id: "n-1",
  event_type: "companion_reply_ready",
  level: "informational",
  title: "Reply ready",
  body: null,
  status: "delivered",
  channels: ["in_app"],
  actions: [],
  action_href: null,
  metadata: null,
  created_at: "2026-06-22T10:00:00.000Z",
  read_at: null,
  archived_at: null,
  ...overrides,
});

const empty = applyPendingMarkReadOverlay([sample()], 1, new Set());
assert.equal(empty.unreadCount, 1);
assert.equal(empty.notifications[0]?.status, "delivered");

const pending = applyPendingMarkReadOverlay(
  [sample({ id: "a" }), sample({ id: "b" })],
  2,
  new Set(["a"]),
);
assert.equal(pending.unreadCount, 1);
assert.equal(pending.notifications[0]?.status, "read");
assert.ok(pending.notifications[0]?.read_at);
assert.equal(pending.notifications[1]?.status, "delivered");

const alreadyRead = applyPendingMarkReadOverlay(
  [sample({ id: "a", status: "read", read_at: "2026-06-22T11:00:00.000Z" })],
  0,
  new Set(["a"]),
);
assert.equal(alreadyRead.unreadCount, 0);
assert.equal(alreadyRead.notifications[0]?.status, "read");

console.log("pending-mark-overlay.test.ts: ok");
