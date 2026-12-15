/**
 * Bridges authoritative Core event names → customer/seller lifecycle catalogs
 * and operational monitoring envelopes.
 * Does not send. Delivery remains gated by Support/shared transport YES
 * and YES_ACTIVATE_OPERATIONAL_MONITORING_OWNER_ALERTS_V1 for push/email.
 */

import {
  CUSTOMER_LIFECYCLE_CATALOG,
  mayEnqueueCustomerLifecycleEmail,
  type CustomerLifecycleEmailEvent,
} from "./customer-lifecycle-events";
import {
  prepareSellerLifecycleDraft,
  type SellerLifecycleEmailEvent,
} from "./seller-lifecycle-events";
import {
  getOperationalEventDefinition,
  type OperationalEventKey,
} from "./operational-monitoring/events";
import { prepareOperationalNotification } from "./operational-monitoring/dispatch";
import type { OperationalRecipientPreference } from "./operational-monitoring/recipients";

/** Known Core/Finance/integration event aliases → operational catalog. */
export const CORE_TO_OPERATIONAL_EVENT: Record<string, OperationalEventKey> = {
  payment_received_without_entitlement: "payment_received_entitlement_missing",
  stripe_core_mismatch: "stripe_core_reconciliation_mismatch",
  payment_failed: "payment_failed",
  invoice_missing: "invoice_or_receipt_missing",
  receipt_missing: "invoice_or_receipt_missing",
  seller_attribution_missing: "seller_attribution_missing",
  commission_missing: "commission_calculation_missing",
  commission_failed: "commission_calculation_failed",
  commission_ready_payout: "commission_ready_manual_payout",
  integration_failed: "integration_failure",
  commerce_sync_failed: "shopify_woocommerce_sync_failure",
  unusual_ai_cost: "unusual_ai_usage_or_cost",
  product_activation_failed: "product_activation_failure",
  email_delivery_failed: "email_delivery_failed",
  self_healing_unresolved: "self_healing_unresolved",
};

export const CORE_TO_CUSTOMER_LIFECYCLE: Record<string, CustomerLifecycleEmailEvent> = {
  account_registered: "account_registered",
  welcome_onboarding: "welcome_onboarding",
  product_purchased: "product_purchased",
  product_activated: "product_activation_success",
  invoice_available: "invoice_receipt_available",
  product_not_configured: "purchased_product_not_configured",
  trial_expiring: "trial_expiring",
  trial_expired: "trial_expired",
  payment_failed: "payment_failed",
  payment_method_updated: "payment_method_updated",
  subscription_renewed: "subscription_renewed",
  annual_renewal_reminder: "annual_renewal_reminder",
  subscription_cancelled: "subscription_cancelled",
  subscription_terminated: "subscription_terminated",
  product_upgraded: "product_upgraded",
  capacity_purchased: "additional_capacity_purchased",
};

export const CORE_TO_SELLER_LIFECYCLE: Record<string, SellerLifecycleEmailEvent> = {
  seller_application_received: "seller_application_received",
  seller_approved: "seller_approved",
  seller_rejected: "seller_rejected",
  seller_suspended: "seller_suspended",
  seller_reactivated: "seller_reactivated",
  seller_academy_access: "seller_academy_access",
  seller_certification_completed: "seller_certification_completed",
  seller_certificate_issued: "seller_certificate_issued",
  seller_first_sale: "seller_first_registered_sale",
  seller_commission_qualified: "seller_commission_qualification",
  seller_commission_payout_ready: "seller_commission_available_payout",
  seller_payout_completed: "seller_manual_payout_completed",
  seller_refund_adjustment: "seller_refund_chargeback_adjustment",
};

export function bridgeCoreEventToOperational(input: {
  coreEvent: string;
  recordRef: string;
  title: string;
  body: string;
  configuredRecipients: OperationalRecipientPreference[];
}) {
  const key = CORE_TO_OPERATIONAL_EVENT[input.coreEvent];
  if (!key || !getOperationalEventDefinition(key)) {
    return { ok: false as const, reason: "unmapped_core_event" };
  }
  return prepareOperationalNotification({
    eventKey: key,
    recordRef: input.recordRef,
    title: input.title,
    body: input.body,
    configuredRecipients: input.configuredRecipients,
  });
}

export function bridgeCoreEventToCustomerLifecycle(input: {
  coreEvent: string;
  paymentVerified: boolean;
}) {
  const event = CORE_TO_CUSTOMER_LIFECYCLE[input.coreEvent];
  if (!event) return { ok: false as const, reason: "unmapped_core_event" };
  const catalog = CUSTOMER_LIFECYCLE_CATALOG.find((r) => r.event === event);
  if (!catalog) return { ok: false as const, reason: "catalog_missing" };
  const gate = mayEnqueueCustomerLifecycleEmail({
    event,
    paymentVerified: input.paymentVerified,
  });
  if (!gate.ok) return gate;
  return {
    ok: true as const,
    event,
    productTemplateBridge: catalog.productTemplateBridge,
    transportAllowed: false as const,
  };
}

export function bridgeCoreEventToSellerLifecycle(input: {
  coreEvent: string;
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  tenantBrandKey: string;
  recipientRef: string;
  correlationId: string;
}) {
  const event = CORE_TO_SELLER_LIFECYCLE[input.coreEvent];
  if (!event) return { ok: false as const, reason: "unmapped_core_event" };
  return prepareSellerLifecycleDraft({
    event,
    locale: input.locale,
    tenantBrandKey: input.tenantBrandKey,
    recipientRef: input.recipientRef,
    correlationId: input.correlationId,
  });
}
