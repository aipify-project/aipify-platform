import assert from "node:assert/strict";
import {
  buildPlatformSalesList,
  escapeCsvCell,
  salesListToCsv,
} from "./platform-sales-list";

{
  const list = buildPlatformSalesList({
    sales: [
      {
        organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        amountMajor: 499,
        currency: "nok",
        createdAtIso: "2026-11-29T15:31:00.000Z",
        providerEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
        productKey: "sales_partner",
        invoiceRef: "in_1UhA4YJYPkrdM68V13P7M7DG",
      },
      {
        organizationId: "32d748eb-9a66-4174-a416-18a813610d3e",
        amountMajor: 499,
        currency: "NOK",
        createdAtIso: "2026-11-29T16:00:00.000Z",
        providerEventId: "evt_platform_own",
      },
      {
        organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        amountMajor: 1,
        currency: "NOK",
        createdAtIso: "2026-11-29T17:00:00.000Z",
        providerEventId: "71e683ce-0000-4000-8000-000000000001",
      },
    ],
  });
  // Platform-own org Stripe evt_* is included; synthetic UUID rows stay out.
  assert.equal(list.total, 2);
  assert.equal(list.grossByCurrency.NOK, 998);
  assert.ok(list.rows.some((r) => r.providerEventId === "evt_1UhA4zJYPkrdM68VOOjFcV3j"));
  assert.ok(list.rows.some((r) => r.providerEventId === "evt_platform_own"));
}

assert.equal(escapeCsvCell("=CMD()"), "'=CMD()");
assert.equal(escapeCsvCell("+1"), "'+1");
assert.match(salesListToCsv([]), /^paid_at,/);

console.log("platform-sales-list.test.ts: ok");
