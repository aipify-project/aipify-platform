import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  PARTNER_MESSAGES_API_PATH,
  PARTNER_MESSAGES_APP_PATH,
  PARTNER_MESSAGES_CLIENT_RULES,
  PARTNER_MESSAGES_UNREAD_COUNT_API_PATH,
  PARTNER_MESSAGE_UNREAD_BADGE,
  SHARED_APP_NOTIFICATIONS_PATH,
  SALES_PARTNER_MESSAGING_PERFORMANCE_MARKER,
} from "./messaging-performance";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("messaging performance marker and paths", () => {
  assert.equal(SALES_PARTNER_MESSAGING_PERFORMANCE_MARKER, "messaging_performance_v1");
  assert.equal(PARTNER_MESSAGES_APP_PATH, "/app/sales-partner/messages");
  assert.equal(SHARED_APP_NOTIFICATIONS_PATH, "/app/notifications");
  assert.equal(PARTNER_MESSAGE_UNREAD_BADGE.status, "live_count_rpc");
  assert.equal(PARTNER_MESSAGE_UNREAD_BADGE.forbiddenFallback, "full_list_fetch");
  assert.equal(PARTNER_MESSAGE_UNREAD_BADGE.apiPath, PARTNER_MESSAGES_UNREAD_COUNT_API_PATH);
});

test("topbar may fetch unread-count only — never full message lists", () => {
  const topbar = readFileSync(
    path.join(root, "components/partners-portal/PartnersPortalTopbarActions.tsx"),
    "utf8",
  );
  assert.match(topbar, /PARTNER_MESSAGES_UNREAD_COUNT_API_PATH|unread-count/);
  assert.doesNotMatch(topbar, /messages\?limit=/);
  assert.doesNotMatch(topbar, /usePollingTask/);
  assert.match(topbar, /PARTNER_MESSAGE_UNREAD_BADGE/);
  assert.match(topbar, /SHARED_APP_NOTIFICATIONS_PATH|notificationsApp\.href/);
  assert.match(topbar, /partnerMessageUnreadBadgeCount|parsePartnerMessageUnreadDto/);
});

test("messages list fetch lives only in messages center panel", () => {
  const panel = readFileSync(
    path.join(root, "components/partners-portal/PartnersMessagesCenterPanel.tsx"),
    "utf8",
  );
  assert.match(panel, new RegExp(PARTNER_MESSAGES_API_PATH.replace(/\//g, "\\/")));
  assert.match(panel, /AbortController/);
  assert.match(panel, /CSP_MESSAGES_CLIENT_FETCH_TIMEOUT_MS|15_000|15000/);
  assert.match(panel, /tabArchive|moveToArchive|archiveEmpty/);

  const notificationsRedirect = readFileSync(
    path.join(root, "app/app/sales-partner/notifications/page.tsx"),
    "utf8",
  );
  assert.match(notificationsRedirect, /redirect/);
  assert.match(notificationsRedirect, /SHARED_APP_NOTIFICATIONS_PATH/);
  assert.doesNotMatch(notificationsRedirect, /CertifiedSalesPartnerNotificationsPanel/);
});

test("nav maps partner notifications to shared APP notifications", () => {
  const phaseC = readFileSync(
    path.join(root, "lib/sales-partner-app-migration/phase-c-shared-surfaces.ts"),
    "utf8",
  );
  assert.match(phaseC, /\/partners\/account\/notifications/);
  assert.match(phaseC, /\/app\/notifications/);
  assert.match(phaseC, /\/partners\/account\/messages/);
  assert.match(phaseC, /SALES_PARTNER_APP_MODULE_BASE\}\/messages/);
  assert.equal(PARTNER_MESSAGES_APP_PATH, "/app/sales-partner/messages");
  assert.equal(SHARED_APP_NOTIFICATIONS_PATH, "/app/notifications");
});

test("client rules forbid layout/topbar list fetches; allow unread count in topbar", () => {
  assert.ok(PARTNER_MESSAGES_CLIENT_RULES.listFetchAllowedOn.includes(PARTNER_MESSAGES_APP_PATH));
  assert.ok(PARTNER_MESSAGES_CLIENT_RULES.listFetchForbiddenIn.includes("topbar"));
  assert.ok(PARTNER_MESSAGES_CLIENT_RULES.listFetchForbiddenIn.includes("layout"));
  assert.ok(PARTNER_MESSAGES_CLIENT_RULES.unreadCountFetchAllowedIn.includes("topbar"));
});
