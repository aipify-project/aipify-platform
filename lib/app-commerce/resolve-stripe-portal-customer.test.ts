import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveStripeCustomerForBillingPortal } from "./resolve-stripe-portal-customer";
import {
  BUSINESS_PACKAGE_CAPACITY_SOURCE,
  KOMPIS_BASE_PACKAGE_CAPACITY,
  AGENT2_COMMERCIAL_READ_CONTRACT_ID,
  emptyAgent2CommercialReadModel,
} from "./agent2-commercial-read-contract";
// Contract id asserted below (v2).

function mockSupabase(handlers: {
  paymentProfile?: { provider: string; provider_customer_id: string } | null;
  paymentEvents?: Array<{ raw_payload: unknown; customer_id: string }>;
  profileError?: boolean;
  eventsError?: boolean;
}) {
  return {
    from(table: string) {
      if (table === "payment_profiles") {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () =>
                    handlers.profileError
                      ? { data: null, error: { message: "fail" } }
                      : { data: handlers.paymentProfile ?? null, error: null },
                };
              },
            };
          },
        };
      }
      if (table === "payment_events") {
        const chain = {
          select() {
            return chain;
          },
          eq() {
            return chain;
          },
          order() {
            return chain;
          },
          limit: async () =>
            handlers.eventsError
              ? { data: null, error: { message: "fail" } }
              : { data: handlers.paymentEvents ?? [], error: null },
        };
        return chain;
      }
      throw new Error(`unexpected table ${table}`);
    },
  } as never;
}

async function main() {
  const fromProfile = await resolveStripeCustomerForBillingPortal({
    supabase: mockSupabase({
      paymentProfile: { provider: "stripe", provider_customer_id: "cus_FromProfile" },
    }),
    aipifyCustomerId: "32d748eb-9a66-4174-a416-18a813610d3e",
  });
  assert.equal(fromProfile.ok, true);
  if (fromProfile.ok) {
    assert.equal(fromProfile.stripeCustomerId, "cus_FromProfile");
    assert.equal(fromProfile.source, "payment_profile");
  }

  const fromEvents = await resolveStripeCustomerForBillingPortal({
    supabase: mockSupabase({
      paymentProfile: null,
      paymentEvents: [
        {
          customer_id: "32d748eb-9a66-4174-a416-18a813610d3e",
          raw_payload: { customer: "cus_FromEvents", invoice: "in_1" },
        },
      ],
    }),
    aipifyCustomerId: "32d748eb-9a66-4174-a416-18a813610d3e",
  });
  assert.equal(fromEvents.ok, true);
  if (fromEvents.ok) {
    assert.equal(fromEvents.stripeCustomerId, "cus_FromEvents");
    assert.equal(fromEvents.source, "payment_events");
  }

  const missing = await resolveStripeCustomerForBillingPortal({
    supabase: mockSupabase({ paymentProfile: null, paymentEvents: [] }),
    aipifyCustomerId: "32d748eb-9a66-4174-a416-18a813610d3e",
  });
  assert.equal(missing.ok, false);

  assert.equal(KOMPIS_BASE_PACKAGE_CAPACITY.users, 1);
  assert.equal(KOMPIS_BASE_PACKAGE_CAPACITY.installations, 1);
  assert.equal(BUSINESS_PACKAGE_CAPACITY_SOURCE.users, 25);
  assert.equal(BUSINESS_PACKAGE_CAPACITY_SOURCE.installations, 10);
  assert.equal(BUSINESS_PACKAGE_CAPACITY_SOURCE.domains, 10);

  const empty = emptyAgent2CommercialReadModel();
  assert.equal(empty.contractId, AGENT2_COMMERCIAL_READ_CONTRACT_ID);
  assert.equal(empty.contractId, "agent2_commercial_subscription_read_v2");
  assert.equal(empty.licenseEntitlements.unknownIsNotZero, true);

  const route = readFileSync(
    join(process.cwd(), "app/api/billing/create-portal-session/route.ts"),
    "utf8",
  );
  assert.match(route, /resolveStripeCustomerForBillingPortal/);
  assert.match(route, /createServiceRoleClient/);
  assert.match(route, /resolveCommerceTenantContext/);
  assert.doesNotMatch(route, /body\.stripe_customer_id/);
  assert.match(route, /account\/subscription\?tab=payment/);

  const page = readFileSync(
    join(process.cwd(), "app/app/account/subscription/page.tsx"),
    "utf8",
  );
  assert.match(page, /pickBestInvoiceAddress/);

  console.log("resolve-stripe-portal-customer.test.ts: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
