/**
 * Authorized resend of existing LIVE Stripe payment events into APP webhook
 * or direct Core fulfillment (same activate + payment_profile path).
 * Owner YES only. No new Checkout. No new charge.
 */
import { createHmac } from "crypto";
import {
  classifyStripeApiFailure,
  isStripeSecretLiveMode,
  isStripeSecretTestMode,
} from "./checkout-policy";
import { AIPIFY_STRIPE_LIVE_WEBHOOK_URL } from "./stripe-live-webhook-destination";
import { maybeActivateKompisLicensesFromAuthorizedStripe } from "./stripe-kompis-license-webhook";
import { maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe } from "./stripe-sp-license-webhook";
import {
  buildPaymentWebhookPayload,
  resolveAipifyCustomerIdFromStripeObject,
} from "./webhook-customer";
import { upsertStripePaymentProfileForCustomer } from "./stripe-payment-profile";
import { mapStripeEventToPaymentEvent } from "@/lib/billing/stripe-client";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const STRIPE_API = "https://api.stripe.com/v1";

export const RESEND_EVENT_TYPES = [
  "checkout.session.completed",
  "invoice.payment_succeeded",
  "invoice.paid",
] as const;

export type ResendTarget = {
  organizationId: string;
  stripePriceId: string;
  stripeProductId: string;
};

export type ResentEventResult = {
  eventId: string;
  type: string;
  httpStatus: number;
  matched: boolean;
  bodyPreview: string;
};

export type ResendMode = "signed_webhook" | "direct_fulfillment";

export type ResendExistingPaymentResult =
  | {
      ok: true;
      target: ResendTarget;
      mode: ResendMode;
      matchedEventCount: number;
      results: ResentEventResult[];
      webhookUrl: string;
    }
  | {
      ok: false;
      reason:
        | "secret_missing"
        | "secret_not_live_mode"
        | "webhook_secret_missing"
        | "permission_denied"
        | "stripe_error"
        | "no_matching_events";
      message: string;
      missingPermission: string | null;
      scanned: number;
      webhookSecretPresent?: boolean;
      webhookSecretLooksValid?: boolean;
    };

type StripeEvent = {
  id?: string;
  type?: string;
  livemode?: boolean;
  created?: number;
  data?: { object?: Record<string, unknown> };
};

function liveSecret():
  | { ok: true; secret: string }
  | { ok: false; reason: "secret_missing" | "secret_not_live_mode" } {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return { ok: false, reason: "secret_missing" };
  if (!isStripeSecretLiveMode(secret) || isStripeSecretTestMode(secret)) {
    return { ok: false, reason: "secret_not_live_mode" };
  }
  return { ok: true, secret };
}

async function stripeGet<T>(secret: string, path: string): Promise<{ status: number; data: T }> {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function metaOf(object: Record<string, unknown> | undefined): Record<string, unknown> {
  return asRecord(object?.metadata) ?? {};
}

function eventMatchesTarget(event: StripeEvent, target: ResendTarget): boolean {
  if (event.livemode !== true) return false;
  const object = asRecord(event.data?.object) ?? {};
  const meta = metaOf(object);
  const org =
    (typeof meta.aipify_org_id === "string" && meta.aipify_org_id) ||
    (typeof meta.csp_customer_org_id === "string" && meta.csp_customer_org_id) ||
    (typeof meta.organization_id === "string" && meta.organization_id) ||
    "";
  if (org === target.organizationId) return true;

  const priceFromMeta =
    (typeof meta.stripe_price_id === "string" && meta.stripe_price_id) ||
    (typeof meta.stripePriceId === "string" && meta.stripePriceId) ||
    "";
  if (priceFromMeta === target.stripePriceId) return true;

  // invoice.paid / payment_succeeded may expose lines differently — accept product id in meta
  const productFromMeta =
    (typeof meta.stripe_product_id === "string" && meta.stripe_product_id) ||
    (typeof meta.product_id === "string" && meta.product_id) ||
    "";
  if (productFromMeta === target.stripeProductId) return true;

  return false;
}

function signStripeWebhookPayload(payload: string, webhookSecret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signed = `${timestamp}.${payload}`;
  const v1 = createHmac("sha256", webhookSecret).update(signed, "utf8").digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

async function listEventsOfType(
  secret: string,
  type: string,
  createdGte: number
): Promise<{ status: number; events: StripeEvent[]; errorMessage: string | null }> {
  const path = `/events?type=${encodeURIComponent(type)}&limit=100&created[gte]=${createdGte}`;
  const listed = await stripeGet<{ data?: StripeEvent[]; error?: { message?: string } }>(
    secret,
    path
  );
  if (listed.status >= 400) {
    return {
      status: listed.status,
      events: [],
      errorMessage: listed.data.error?.message ?? "list_events_failed",
    };
  }
  return {
    status: listed.status,
    events: Array.isArray(listed.data.data) ? listed.data.data : [],
    errorMessage: null,
  };
}

async function collectMatchingEvents(
  secret: string,
  target: ResendTarget
): Promise<
  | { ok: true; matched: StripeEvent[]; scanned: number }
  | {
      ok: false;
      reason: "permission_denied" | "stripe_error";
      message: string;
      missingPermission: string | null;
      scanned: number;
    }
> {
  const createdGte = Math.floor(Date.UTC(2026, 10, 29, 0, 0, 0) / 1000);
  const matched: StripeEvent[] = [];
  let scanned = 0;

  for (const type of RESEND_EVENT_TYPES) {
    const listed = await listEventsOfType(secret, type, createdGte);
    if (listed.status >= 400) {
      const classified = classifyStripeApiFailure({
        status: listed.status,
        message: listed.errorMessage ?? "list_events_failed",
      });
      return {
        ok: false,
        reason: classified.kind === "permission_denied" ? "permission_denied" : "stripe_error",
        message: classified.message,
        missingPermission:
          classified.kind === "permission_denied" ? classified.missingPermission : null,
        scanned,
      };
    }
    scanned += listed.events.length;
    for (const event of listed.events) {
      if (eventMatchesTarget(event, target)) matched.push(event);
    }
  }

  matched.sort((a, b) => {
    // Prefer invoice events for ledger/PDF reconcile; checkout last (license already idempotent).
    const rank = (t: string | undefined) =>
      t === "invoice.paid" ? 0 : t === "invoice.payment_succeeded" ? 1 : t === "checkout.session.completed" ? 2 : 3;
    return rank(a.type) - rank(b.type);
  });

  return { ok: true, matched, scanned };
}

async function fulfillEventDirect(event: StripeEvent): Promise<ResentEventResult> {
  const eventId = typeof event.id === "string" ? event.id : "";
  const type = typeof event.type === "string" ? event.type : "unknown";
  const object = asRecord(event.data?.object) ?? {};
  const supabase = createServiceRoleClient();

  const mappedEvent = mapStripeEventToPaymentEvent(type);
  if (mappedEvent) {
    const customerId = resolveAipifyCustomerIdFromStripeObject(object);
    await supabase.rpc("handle_payment_webhook_event", {
      p_provider: "stripe",
      p_event_type: mappedEvent,
      p_payload: buildPaymentWebhookPayload(object, { stripeEventId: eventId }),
      p_customer_id: customerId,
    });
  }

  let spLicense: { attempted: boolean; applied: boolean; reason?: string; licenseId?: string } | null =
    null;
  if (eventId) {
    spLicense = await maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe({
      eventId,
      eventType: type,
      object,
    });
  }

  let kompisLicense: {
    attempted: boolean;
    applied: boolean;
    reason?: string;
    productKey?: string;
    planOrVariant?: string;
  } | null = null;
  if (eventId) {
    kompisLicense = await maybeActivateKompisLicensesFromAuthorizedStripe({
      eventId,
      eventType: type,
      object,
    });
  }

  let paymentProfile: { ok: boolean; reason?: string } | null = null;
  if (type === "checkout.session.completed") {
    const aipifyCustomerId = resolveAipifyCustomerIdFromStripeObject(object);
    const stripeCustomerId =
      typeof object.customer === "string" && object.customer.startsWith("cus_")
        ? object.customer
        : "";
    if (aipifyCustomerId && stripeCustomerId) {
      paymentProfile = await upsertStripePaymentProfileForCustomer({
        supabase,
        aipifyCustomerId,
        stripeCustomerId,
      });
    }
  }

  const applied = spLicense?.applied === true || kompisLicense?.applied === true;
  return {
    eventId,
    type,
    httpStatus:
      applied ||
      (spLicense?.reason === undefined &&
        (kompisLicense == null ||
          kompisLicense.attempted === false ||
          kompisLicense.reason === undefined))
        ? 200
        : 422,
    matched: true,
    bodyPreview: JSON.stringify({
      mode: "direct_fulfillment",
      sp_license: spLicense,
      kompis_license: kompisLicense,
      payment_profile: paymentProfile,
    }).slice(0, 240),
  };
}

/**
 * Find existing LIVE paid events for the target org/price and either:
 * - deliver them to the APP webhook with a valid Production signature, or
 * - fulfill Core directly (same activate + payment_profile chain) when whsec is unavailable.
 */
export async function resendExistingLivePaymentEvents(
  target: ResendTarget,
  options?: { preferDirectFulfillment?: boolean }
): Promise<ResendExistingPaymentResult> {
  const secretGate = liveSecret();
  if (!secretGate.ok) {
    return {
      ok: false,
      reason: secretGate.reason,
      message:
        secretGate.reason === "secret_missing"
          ? "STRIPE_SECRET_KEY missing"
          : "STRIPE_SECRET_KEY is not LIVE mode",
      missingPermission: null,
      scanned: 0,
    };
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  const webhookSecretPresent = webhookSecret.length > 0;
  const webhookSecretLooksValid = webhookSecret.startsWith("whsec_");
  const useDirect =
    options?.preferDirectFulfillment === true || !webhookSecretLooksValid;

  const collected = await collectMatchingEvents(secretGate.secret, target);
  if (!collected.ok) {
    return {
      ok: false,
      reason: collected.reason,
      message: collected.message,
      missingPermission: collected.missingPermission,
      scanned: collected.scanned,
      webhookSecretPresent,
      webhookSecretLooksValid,
    };
  }

  if (collected.matched.length === 0) {
    return {
      ok: false,
      reason: "no_matching_events",
      message: "No LIVE matching Stripe events found for org/price since 2026-11-29 UTC",
      missingPermission: null,
      scanned: collected.scanned,
      webhookSecretPresent,
      webhookSecretLooksValid,
    };
  }

  const results: ResentEventResult[] = [];
  for (const event of collected.matched) {
    const eventId = typeof event.id === "string" ? event.id : "";
    const type = typeof event.type === "string" ? event.type : "unknown";
    if (!eventId) continue;

    const full = await stripeGet<StripeEvent & { error?: { message?: string } }>(
      secretGate.secret,
      `/events/${encodeURIComponent(eventId)}`
    );
    if (full.status >= 400 || !full.data.id) {
      results.push({
        eventId,
        type,
        httpStatus: full.status,
        matched: true,
        bodyPreview: (full.data.error?.message ?? "retrieve_failed").slice(0, 180),
      });
      continue;
    }

    if (useDirect) {
      results.push(await fulfillEventDirect(full.data));
      continue;
    }

    const payload = JSON.stringify(full.data);
    const signature = signStripeWebhookPayload(payload, webhookSecret);
    const delivered = await fetch(AIPIFY_STRIPE_LIVE_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": signature,
      },
      body: payload,
    });
    const text = await delivered.text();
    results.push({
      eventId,
      type,
      httpStatus: delivered.status,
      matched: true,
      bodyPreview: text.slice(0, 240),
    });
  }

  return {
    ok: true,
    target,
    mode: useDirect ? "direct_fulfillment" : "signed_webhook",
    matchedEventCount: collected.matched.length,
    results,
    webhookUrl: AIPIFY_STRIPE_LIVE_WEBHOOK_URL,
  };
}
