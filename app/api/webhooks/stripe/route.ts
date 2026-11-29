import { NextResponse } from "next/server";
import {
  buildPaymentWebhookPayload,
  resolveAipifyCustomerIdFromStripeObject,
} from "@/lib/app-commerce/webhook-customer";
import { maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe } from "@/lib/app-commerce/stripe-sp-license-webhook";
import {
  authorizeStripeWebhook,
  mapStripeEventToPaymentEvent,
} from "@/lib/billing/stripe-client";
import { maybeApplyCspPaidPeriodFromAuthorizedStripeTest } from "@/lib/certified-sales-partner/stripe-test-webhook";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Stripe webhook — signature fail-closed (#365), then Core mutation via service_role only.
 * Never call payment mutation RPCs with the anon/authenticated PostgREST key.
 * Customer UUID comes only from verified Stripe metadata — never Stripe cus_* as uuid.
 *
 * Staging may lack handle_payment_webhook_event / register_trial_payment_method —
 * those calls are best-effort so SP license + CSP TEST bridges still run after signature.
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
      const paymentPayload = buildPaymentWebhookPayload(object);
      // Staging Core may lack payment SoR — ignore RPC errors so SP/CSP bridges still run.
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

    // Sales Partner commercial license — verified payment only, after signature gate.
    let spLicense: { attempted: boolean; applied: boolean; reason?: string } | null = null;
    if (eventId) {
      spLicense = await maybeActivateSalesPartnerCommercialLicenseFromAuthorizedStripe({
        eventId,
        eventType: event.type,
        object,
      });
    }

    // CSP commission: TEST bridge only, after signature gate, metadata-driven, never LIVE.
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
    }

    return NextResponse.json({
      received: true,
      event_type: event.type,
      ...(spLicense ? { sp_license: spLicense } : {}),
    });
  } catch {
    return NextResponse.json({ error: "Failed to process Stripe webhook" }, { status: 500 });
  }
}
