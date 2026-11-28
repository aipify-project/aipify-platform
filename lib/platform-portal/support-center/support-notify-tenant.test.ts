import assert from "node:assert/strict";
import {
  SUPPORT_NOTIFY_CHAIN_FIXTURES,
  buildSupportPublicReplyNotifyMetadata,
  evaluateSupportNotifyChainFixture,
  resolvePresenceTenantFromCompany,
  resolvePresenceTenantFromCompanyDetailed,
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

assert.deepEqual(
  resolvePresenceTenantFromCompanyDetailed({
    companyId: "co-1",
    isPlatform: true,
    customers: [{ id: "cu-1", company_id: "co-1" }],
  }),
  { ok: false, customerId: null, skipReason: "platform_company" },
);

assert.equal(
  resolvePresenceTenantFromCompany({
    companyId: "co-1",
    isPlatform: false,
    customers: [],
  }),
  null,
);

assert.deepEqual(
  resolvePresenceTenantFromCompanyDetailed({
    companyId: "co-1",
    isPlatform: false,
    customers: [],
  }),
  { ok: false, customerId: null, skipReason: "no_customer_for_company" },
);

// V6 fail-closed: multi-customer MUST NOT pick oldest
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
  null,
);

assert.deepEqual(
  resolvePresenceTenantFromCompanyDetailed({
    companyId: "co-1",
    isPlatform: false,
    customers: [
      { id: "cu-new", company_id: "co-1", created_at: "2026-11-28T00:00:00.000Z" },
      { id: "cu-old", company_id: "co-1", created_at: "2026-01-01T00:00:00.000Z" },
    ],
  }),
  { ok: false, customerId: null, skipReason: "ambiguous_multi_customer" },
);

// Unique customer → notify that exact customer (not arbitrary among others)
assert.equal(
  resolvePresenceTenantFromCompany({
    companyId: "co-1",
    isPlatform: false,
    customers: [
      { id: "cu-only", company_id: "co-1", created_at: "2026-06-01T00:00:00.000Z" },
      { id: "cu-other", company_id: "co-2", created_at: "2025-01-01T00:00:00.000Z" },
    ],
  }),
  "cu-only",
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

// Chain fixtures: multi-tenant, guest/platform, internal note, ambiguity
for (const fixture of SUPPORT_NOTIFY_CHAIN_FIXTURES) {
  const result = evaluateSupportNotifyChainFixture(fixture);
  assert.equal(
    result.wouldNotify,
    fixture.expectNotify,
    `fixture ${fixture.id} wouldNotify`,
  );
  assert.equal(
    result.skipReason,
    fixture.expectSkipReason,
    `fixture ${fixture.id} skipReason`,
  );
  if (fixture.expectNotify) {
    assert.ok(result.customerId);
    assert.equal(
      result.customerId,
      fixture.customers.find((c) => c.company_id === fixture.companyId)?.id,
    );
  } else if (fixture.visibility === "customer_visible") {
    assert.equal(result.customerId, null);
  }
}

console.log("support-notify-tenant.test.ts: ok");
