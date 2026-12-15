/**
 * Customer / seller lifecycle automation intents.
 * Prepares authoritative, idempotent intents against existing catalogs.
 * Transport remains OFF until a separate activation YES.
 * Never invents Stripe receipts or hardcoded tenant brand/email.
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
  bridgeCoreEventToSellerLifecycle,
  CORE_TO_CUSTOMER_LIFECYCLE,
} from "./lifecycle-event-bridge";

export type LifecycleIntentState = "prepared" | "suppressed" | "rejected";

export type CustomerLifecycleIntent = {
  plane: "customer";
  event: CustomerLifecycleEmailEvent;
  correlationId: string;
  recipientRef: string;
  locale: string;
  productTemplateBridge: string | null;
  idempotencyKey: string;
  state: LifecycleIntentState;
  transportAllowed: false;
  reason: string | null;
};

export type SellerLifecycleIntent = {
  plane: "seller";
  event: SellerLifecycleEmailEvent;
  correlationId: string;
  recipientRef: string;
  locale: string;
  tenantBrandKey: string;
  idempotencyKey: string;
  state: LifecycleIntentState;
  transportAllowed: false;
  reason: string | null;
};

function assertOpaqueRecipientRef(recipientRef: string): boolean {
  const ref = recipientRef.trim();
  return ref.length > 0 && !ref.includes("@");
}

/** Prepare a customer lifecycle intent from a Core event alias. */
export function prepareCustomerLifecycleIntent(input: {
  coreEvent: string;
  paymentVerified: boolean;
  correlationId: string;
  recipientRef: string;
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
}): CustomerLifecycleIntent | { ok: false; reason: string } {
  if (!assertOpaqueRecipientRef(input.recipientRef)) {
    return { ok: false, reason: "recipient_ref_invalid" };
  }
  const fromCore = CORE_TO_CUSTOMER_LIFECYCLE[input.coreEvent];
  if (!fromCore) {
    return { ok: false, reason: "unmapped_core_event" };
  }
  const gate = mayEnqueueCustomerLifecycleEmail({
    event: fromCore,
    paymentVerified: input.paymentVerified,
  });
  const catalog = CUSTOMER_LIFECYCLE_CATALOG.find((r) => r.event === fromCore);
  const idempotencyKey = `customer-lifecycle:${fromCore}:${input.correlationId}:${input.recipientRef.trim()}`;
  if (!gate.ok) {
    return {
      plane: "customer",
      event: fromCore,
      correlationId: input.correlationId,
      recipientRef: input.recipientRef.trim(),
      locale: input.locale,
      productTemplateBridge: catalog?.productTemplateBridge ?? null,
      idempotencyKey,
      state: "rejected",
      transportAllowed: false,
      reason: gate.reason,
    };
  }
  return {
    plane: "customer",
    event: fromCore,
    correlationId: input.correlationId,
    recipientRef: input.recipientRef.trim(),
    locale: input.locale,
    productTemplateBridge: catalog?.productTemplateBridge ?? null,
    idempotencyKey,
    state: "prepared",
    transportAllowed: false,
    reason: "transport_off_awaiting_activation_yes",
  };
}

/** Prepare a seller lifecycle intent from a Core event alias. */
export function prepareSellerLifecycleIntent(input: {
  coreEvent: string;
  locale: "en" | "no" | "sv" | "da" | "pl" | "uk" | "es";
  tenantBrandKey: string;
  recipientRef: string;
  correlationId: string;
}): SellerLifecycleIntent | { ok: false; reason: string } {
  const bridged = bridgeCoreEventToSellerLifecycle({
    coreEvent: input.coreEvent,
    locale: input.locale,
    tenantBrandKey: input.tenantBrandKey,
    recipientRef: input.recipientRef,
    correlationId: input.correlationId,
  });
  if (!bridged.ok) {
    return { ok: false, reason: bridged.reason };
  }
  return {
    plane: "seller",
    event: bridged.event,
    correlationId: input.correlationId,
    recipientRef: bridged.recipientRef,
    locale: bridged.locale,
    tenantBrandKey: bridged.tenantBrandKey,
    idempotencyKey: bridged.idempotencyKey,
    state: "prepared",
    transportAllowed: false,
    reason: "transport_off_awaiting_activation_yes",
  };
}

/** Direct seller prepare when Core event already resolved to catalog event. */
export function prepareSellerLifecycleIntentFromCatalog(
  input: Parameters<typeof prepareSellerLifecycleDraft>[0],
): SellerLifecycleIntent | { ok: false; reason: string } {
  const draft = prepareSellerLifecycleDraft(input);
  if (!draft.ok) return draft;
  return {
    plane: "seller",
    event: draft.event,
    correlationId: input.correlationId,
    recipientRef: draft.recipientRef,
    locale: draft.locale,
    tenantBrandKey: draft.tenantBrandKey,
    idempotencyKey: draft.idempotencyKey,
    state: "prepared",
    transportAllowed: false,
    reason: "transport_off_awaiting_activation_yes",
  };
}
