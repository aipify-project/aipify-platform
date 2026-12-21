import assert from "node:assert/strict";
import test from "node:test";
import {
  countCspPartnerUniqueCustomers,
  type CspListClient,
  type CspListQuery,
} from "./partner-scoped-read";

function fakeClient(tables: Record<string, Array<Record<string, unknown>>>): CspListClient {
  return {
    from(table: string) {
      let current = [...(tables[table] ?? [])];
      const query: CspListQuery = {
        select() {
          return query;
        },
        eq(column, value) {
          current = current.filter((row) => row[column] === value);
          return query;
        },
        in(column, values) {
          current = current.filter((row) => values.includes(String(row[column])));
          return query;
        },
        order() {
          return query;
        },
        limit(count) {
          current = current.slice(0, count);
          return query;
        },
        then(resolve, reject) {
          return Promise.resolve({ data: current, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

test("unique customers count distinct orgs, not qualified-sale rows", async () => {
  const client = fakeClient({
    csp_qualified_sales: [
      { partner_id: "p1", customer_org_id: "org-a", status: "earned" },
      { partner_id: "p1", customer_org_id: "org-a", status: "registered_awaiting_second_payment" },
      { partner_id: "p1", customer_org_id: "org-b", status: "paid" },
      { partner_id: "p1", customer_org_id: "org-c", status: "rejected" },
      { partner_id: "p2", customer_org_id: "org-d", status: "earned" },
    ],
  });
  assert.equal(await countCspPartnerUniqueCustomers(client, "p1"), 2);
});

test("unique customers stay verified zero when the partner has no sales", async () => {
  const client = fakeClient({ csp_qualified_sales: [] });
  assert.equal(await countCspPartnerUniqueCustomers(client, "p1"), 0);
});
