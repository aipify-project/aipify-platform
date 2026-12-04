import assert from "node:assert/strict";
import { readKnownStripeBillingRefsForOrganization } from "./known-stripe-billing-refs";

type FakeRow = {
  raw_payload: Record<string, unknown>;
  customer_id: string;
  provider_event_id: string;
};

function fakeClient(rows: FakeRow[]) {
  const state: { filters: Array<[string, string]> } = { filters: [] };
  const builder: Record<string, unknown> = {};
  builder.select = () => builder;
  builder.eq = (column: string, value: string) => {
    state.filters.push([column, value]);
    return builder;
  };
  builder.order = () => builder;
  builder.limit = () => builder;
  builder.then = (
    resolve: (value: { data: FakeRow[]; error: null }) => void,
    reject?: (reason: unknown) => void,
  ) => {
    try {
      const customer = state.filters.find((f) => f[0] === "customer_id")?.[1];
      const data = rows.filter((row) => {
        if (customer && row.customer_id !== customer) return false;
        return true;
      });
      resolve({ data, error: null });
    } catch (error) {
      reject?.(error);
    }
    return Promise.resolve();
  };
  return {
    from(table: string) {
      assert.equal(table, "payment_events");
      return builder;
    },
  };
}

async function main() {
  const org = "32d748eb-9a66-4174-a416-18a813610d3e";
  const other = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

  const rows: FakeRow[] = [
    {
      customer_id: org,
      provider_event_id: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
      raw_payload: {
        id: "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
        object: "checkout.session",
        invoice: "in_1UhA4YJYPkrdM68V13P7M7DG",
        subscription: "sub_1UhA4wJYPkrdM68Vkqk3ncS5",
        metadata: { aipify_org_id: org },
      },
    },
    {
      customer_id: other,
      provider_event_id: "evt_other",
      raw_payload: {
        id: "cs_live_other",
        invoice: "in_other",
        subscription: "sub_other",
        metadata: { aipify_org_id: other },
      },
    },
  ];

  const refs = await readKnownStripeBillingRefsForOrganization({
    // @ts-expect-error minimal fake client
    supabase: fakeClient(rows),
    organizationId: org,
    customerId: org,
  });

  assert.deepEqual(refs.invoiceIds, ["in_1UhA4YJYPkrdM68V13P7M7DG"]);
  assert.deepEqual(refs.subscriptionIds, ["sub_1UhA4wJYPkrdM68Vkqk3ncS5"]);
  assert.deepEqual(refs.checkoutSessionIds, [
    "cs_live_agsJd1rRXVBChGVnjMfeWNf2hJxFI2IVdFL4MRkzitRAyyCLUgwc3J0YDz",
  ]);

  console.log("known-stripe-billing-refs.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
