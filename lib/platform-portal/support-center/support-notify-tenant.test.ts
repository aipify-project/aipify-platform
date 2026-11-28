import assert from "node:assert/strict";
import {
  buildSupportPublicReplyNotifyMetadata,
  resolvePresenceTenantFromCompany,
  supportNotifyDeepLink,
} from "./support-notify-tenant";

assert.equal(
  resolvePresenceTenantFromCompany({
    companyId: "co-1",
    isPlatform: true,
    customers: [{ id: "cu-1", company_id: "co-1" }],
  }),
  null,
);

assert.equal(
  resolvePresenceTenantFromCompany({
    companyId: "co-1",
    isPlatform: false,
    customers: [],
  }),
  null,
);

assert.equal(
  resolvePresenceTenantFromCompany({
    companyId: "co-1",
    isPlatform: false,
    customers: [
      { id: "cu-new", company_id: "co-1", created_at: "2026-11-28T00:00:00.000Z" },
      { id: "cu-old", company_id: "co-1", created_at: "2026-01-01T00:00:00.000Z" },
      { id: "cu-other", company_id: "co-2", created_at: "2025-01-01T00:00:00.000Z" },
    ],
  }),
  "cu-old",
);

assert.equal(supportNotifyDeepLink("t-1"), "/app/support/requests/t-1");
assert.equal(
  buildSupportPublicReplyNotifyMetadata({
    ticketId: "t-1",
    companyId: "co-1",
    appMessageId: "m-1",
    platformMessageId: "pm-1",
  }).source,
  "platform_support_send_public_reply",
);

console.log("support-notify-tenant.test.ts: ok");
