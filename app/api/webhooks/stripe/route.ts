import { NextResponse } from "next/server";
import {
  buildPaymentWebhookPayload,
  resolveAipifyCustomerIdFromStripeObject,
} from "@/lib/app-commerce/webhook-customer";
import { maybeActivateKompisLicensesFromAuthorizedStripe } from "@/lib/app-commerce/stripe-kompis-license-webhook";
import { maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe } from "@/lib/app-commerce/stripe-sp-license-webhook";
import { upsertStripePaymentProfileForCustomer } from "@/lib/app-commerce/stripe-payment-profile";
import { prepareCommercialEmailEvent } from "@/lib/app-commerce/commercial-email-events";
import {
  authorizeStripeWebhook,
  mapStripeEventToPaymentEvent,
} from "@/lib/billing/stripe-client";
import { maybeApplyCspPaidPeriodFromAuthorizedStripeLive } from "@/lib/certified-sales-partner/stripe-live-webhook";
import { maybeApplyCspPaidPeriodFromAuthorizedStripeTest } from "@/lib/certified-sales-partner/stripe-test-webhook";
import { maybeRecordGuestPublicCheckoutFromAuthorizedStripe } from "@/lib/global-checkout/guest-webhook";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Stripe webhook — signature fail-closed (#365), then Core mutation via service_role only.
 * Never call payment mutation RPCs with the anon/authenticated PostgREST key.
 * Customer UUID comes only from verified Stripe metadata — never Stripe cus_* as uuid.
 *
 * Staging may lack handle_payment_webhook_event / register_trial_payment_method —
 * those calls are best-effort so SP license + CSP TEST bridges still run after signature.
 *
 * Lifetime Unonight subscription rows are never rewritten here — SP fulfillment uses
 * activate_sales_partner_commercial_license_from_payment + payment_profiles only.
 * Kompis Web / Kompis Bedrift fulfillment uses the verified-payment Kompis writers
 * after the same signature gate. Checkout flags stay closed until owner YES.
 */
export async function POST(request: Request) {
  try {
    const payload = await request.text();
    const signature = request.headers.get("stripe-signature");
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const authorized = authorizeStripeWebhook({
      payload,
      signature,
      secret: webhookSecret,
    });
    if (!authorized.ok) {
      return NextResponse.json({ error: authorized.error }, { status: authorized.status });
    }

    const event = JSON.parse(payload) as {
      id?: string;
      type: string;
      data: { object: Record<string, unknown> };
    };

    const mappedEvent = mapStripeEventToPaymentEvent(event.type);
    const supabase = createServiceRoleClient();
    const object = event.data.object;

    if (mappedEvent) {
      const customerId = resolveAipifyCustomerIdFromStripeObject(object);
      const paymentPayload = buildPaymentWebhookPayload(object, {
        stripeEventId: typeof event.id === "string" ? event.id : null,
      });
      // Staging Core may lack payment SoR — ignore RPC errors so SP/CSP bridges still run.
      // Do not force plan_key=starter into subscriptions — Lifetime must stay intact.
      await supabase.rpc("handle_payment_webhook_event", {
        p_provider: "stripe",
        p_event_type: mappedEvent,
        p_payload: paymentPayload,
        p_customer_id: customerId,
      });
    }

    if (event.type === "checkout.session.completed" || event.type === "payment_method.attached") {
      const customer = object.customer as string | undefined;
      if (customer) {
        await supabase.rpc("register_trial_payment_method", {
          p_stripe_customer_id: customer,
        });
      }
    }

    const eventId = typeof event.id === "string" ? event.id : "";

    // Guest public checkout — verified payment only; no org invent.
    let guestPublicCheckout: {
      attempted: boolean;
      applied: boolean;
      reason?: string;
      purchaseId?: string;
    } | null = null;
    if (eventId) {
      guestPublicCheckout = await maybeRecordGuestPublicCheckoutFromAuthorizedStripe({
        eventId,
        eventType: event.type,
        object,
      });
    }

    // Sales Partner commercial license — verified payment only, after signature gate.
    // Requires existing org UUID metadata (APP path). Guest path uses activation binder.
    let spLicense: {
      attempted: boolean;
      applied: boolean;
      reason?: string;
      licenseId?: string;
    } | null = null;
    if (eventId) {
      spLicense = await maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe({
        eventId,
        eventType: event.type,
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
        eventType: event.type,
        object,
      });
    }

    // Bind Stripe cus_* for invoice PDF / next-period reads — never touch Lifetime rows.
    let paymentProfile: { ok: boolean; reason?: string } | null = null;
    if (event.type === "checkout.session.completed") {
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

    if (spLicense?.applied && eventId) {
      const meta =
        object.metadata && typeof object.metadata === "object" && !Array.isArray(object.metadata)
          ? (object.metadata as Record<string, unknown>)
          : {};
      const orgRef =
        typeof meta.aipify_org_id === "string" ? meta.aipify_org_id : "tenant";
      const recipientRef =
        typeof meta.aipify_customer_id === "string" ? meta.aipify_customer_id : "recipient";
      // Core product-delivery signal draft — transport remains closed until Agent 4 YES.
      prepareCommercialEmailEvent({
        event: "commerce_purchase_confirmed",
        locale: "no",
        tenantRef: orgRef,
        recipientRef,
        correlationId: eventId,
      });
    }

    // CSP commission: TEST bridge remains default-off. LIVE capture stays fail-closed
    // until exact owner YES sets AIPIFY_CSP_STRIPE_LIVE_WIRING=1.
    if (eventId) {
      await maybeApplyCspPaidPeriodFromAuthorizedStripeTest({
        eventId,
        eventType: event.type,
        object: object as {
          id?: string;
          amount_paid?: number;
          metadata?: Record<string, unknown> | null;
        },
      });
      await maybeApplyCspPaidPeriodFromAuthorizedStripeLive({
        eventId,
        eventType: event.type,
        object,
      });
    }

    console.info(
      JSON.stringify({
        scope: "stripe_webhook",
        event_id: eventId || null,
        event_type: event.type,
        mapped_event: mappedEvent,
        guest_public_checkout: guestPublicCheckout,
        sp_license: spLicense,
        kompis_license: kompisLicense,
        payment_profile: paymentProfile,
      })
    );

    return NextResponse.json({
      received: true,
      event_type: event.type,
      ...(guestPublicCheckout ? { guest_public_checkout: guestPublicCheckout } : {}),
      ...(spLicense ? { sp_license: spLicense } : {}),
      ...(kompisLicense ? { kompis_license: kompisLicense } : {}),
      ...(paymentProfile ? { payment_profile: paymentProfile } : {}),
    });
  } catch {
    return NextResponse.json({ error: "Failed to process Stripe webhook" }, { status: 500 });
  }
}
