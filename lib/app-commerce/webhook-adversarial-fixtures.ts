/**
 * Isolated adversarial fixtures for Stripe SP license webhook activation.
 * Pure — no network, no Core writes. Evidence for V7 security/regression.
 */

import type { maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe } from "./stripe-sp-license-webhook";
import { resolveSalesPartnerCommercialLicenseLevel } from "./sales-partner-license-level";

export type WebhookFixtureCase = {
  id: string;
  expectAttempted: boolean;
  expectApplied: boolean;
  expectReasonIncludes?: string;
  event: {
    eventId: string;
    eventType: string;
    object: Record<string, unknown>;
  };
};

const VALID_TENANT = "11111111-1111-4111-8111-111111111111";
const VALID_USER = "22222222-2222-4222-8222-222222222222";

export const SP_LICENSE_WEBHOOK_ADVERSARIAL_FIXTURES: WebhookFixtureCase[] = [
  {
    id: "happy_checkout_paid_starter",
    expectAttempted: true,
    expectApplied: false, // applied requires live RPC; fixture only asserts attempt path
    expectReasonIncludes: undefined,
    event: {
      eventId: "evt_test_happy_1",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_happy_1",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
          aipify_org_id: VALID_TENANT,
          aipify_customer_id: VALID_TENANT,
          aipify_auth_user_id: VALID_USER,
        },
      },
    },
  },
  {
    id: "wrong_event_type_ignored",
    expectAttempted: false,
    expectApplied: false,
    expectReasonIncludes: "event_not_checkout_completed",
    event: {
      eventId: "evt_test_invoice_1",
      eventType: "invoice.paid",
      object: {
        id: "in_test_1",
        metadata: { product_key: "sales_partner_commercial" },
      },
    },
  },
  {
    id: "payment_not_paid",
    expectAttempted: false,
    expectApplied: false,
    expectReasonIncludes: "payment_not_paid",
    event: {
      eventId: "evt_test_unpaid_1",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_unpaid",
        payment_status: "unpaid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
          aipify_org_id: VALID_TENANT,
        },
      },
    },
  },
  {
    id: "wrong_product_key",
    expectAttempted: false,
    expectApplied: false,
    expectReasonIncludes: "not_sales_partner_commercial",
    event: {
      eventId: "evt_test_wrong_product",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_wp",
        payment_status: "paid",
        metadata: {
          product_key: "website_kompis",
          aipify_org_id: VALID_TENANT,
        },
      },
    },
  },
  {
    id: "custom_level_no_auto",
    expectAttempted: true,
    expectApplied: false,
    expectReasonIncludes: "custom_no_auto_checkout",
    event: {
      eventId: "evt_test_custom",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_custom",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          license_level_key: "custom",
          aipify_org_id: VALID_TENANT,
        },
      },
    },
  },
  {
    id: "missing_tenant",
    expectAttempted: true,
    expectApplied: false,
    expectReasonIncludes: "owner_tenant_required",
    event: {
      eventId: "evt_test_no_tenant",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_no_tenant",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
        },
      },
    },
  },
  {
    id: "invalid_tenant_uuid",
    expectAttempted: true,
    expectApplied: false,
    expectReasonIncludes: "owner_tenant_required",
    event: {
      eventId: "evt_test_bad_uuid",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_bad_uuid",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
          aipify_org_id: "not-a-uuid",
        },
      },
    },
  },
  {
    id: "level_unresolved",
    expectAttempted: true,
    expectApplied: false,
    expectReasonIncludes: "license_level_unresolved",
    event: {
      eventId: "evt_test_no_level",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_no_level",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          aipify_org_id: VALID_TENANT,
        },
      },
    },
  },
  {
    id: "expired_checkout_session_shape",
    expectAttempted: false,
    expectApplied: false,
    expectReasonIncludes: "payment_not_paid",
    event: {
      eventId: "evt_test_expired",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_expired",
        payment_status: "unpaid",
        status: "expired",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
          aipify_org_id: VALID_TENANT,
        },
      },
    },
  },
  {
    id: "yearly_starter_offer_resolves_level",
    expectAttempted: true,
    expectApplied: false,
    event: {
      eventId: "evt_test_year_1",
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_year_1",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_year_nok",
          aipify_org_id: VALID_TENANT,
          aipify_customer_id: VALID_TENANT,
          aipify_auth_user_id: VALID_USER,
        },
      },
    },
  },
  {
    id: "duplicate_event_same_payment_ref",
    expectAttempted: true,
    expectApplied: false,
    event: {
      eventId: "evt_test_happy_1", // same as happy — idempotency key at Core
      eventType: "checkout.session.completed",
      object: {
        id: "cs_test_happy_1",
        payment_status: "paid",
        metadata: {
          product_key: "sales_partner_commercial",
          commerce_offer_id: "sales_partner_commercial_starter_month_nok",
          aipify_org_id: VALID_TENANT,
          aipify_customer_id: VALID_TENANT,
          aipify_auth_user_id: VALID_USER,
        },
      },
    },
  },
];

/** Pure pre-RPC gate checks mirroring stripe-sp-license-webhook (no service role). */
export function evaluateWebhookFixturePreRpc(fixture: WebhookFixtureCase): {
  attempted: boolean;
  applied: false;
  reason?: string;
} {
  const { eventType, object } = fixture.event;
  if (eventType !== "checkout.session.completed") {
    return { attempted: false, applied: false, reason: "event_not_checkout_completed" };
  }
  const paymentStatus = typeof object.payment_status === "string" ? object.payment_status : "";
  if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    return { attempted: false, applied: false, reason: "payment_not_paid" };
  }
  const meta =
    object.metadata && typeof object.metadata === "object" && !Array.isArray(object.metadata)
      ? (object.metadata as Record<string, unknown>)
      : null;
  const productKey =
    typeof meta?.product_key === "string" ? meta.product_key.toLowerCase() : "";
  if (productKey !== "sales_partner_commercial") {
    return { attempted: false, applied: false, reason: "not_sales_partner_commercial" };
  }

  const level = resolveSalesPartnerCommercialLicenseLevel(meta);
  if (!level) {
    return { attempted: true, applied: false, reason: "license_level_unresolved" };
  }
  if (level === "custom") {
    return { attempted: true, applied: false, reason: "custom_no_auto_checkout" };
  }

  const tenant =
    typeof meta?.aipify_org_id === "string"
      ? meta.aipify_org_id
      : typeof meta?.organization_id === "string"
        ? meta.organization_id
        : "";
  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!tenant || !uuidRe.test(tenant)) {
    return { attempted: true, applied: false, reason: "owner_tenant_required" };
  }

  return { attempted: true, applied: false, reason: "would_call_activate_rpc" };
}

// Keep type import used for documentation linkage
export type SpWebhookFn = typeof maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe;
