import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { ensureAipifyStripeLiveWebhookDestination } from "@/lib/app-commerce/stripe-live-webhook-destination";
import { resendExistingLivePaymentEvents } from "@/lib/app-commerce/stripe-live-event-resend";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Legacy token (V18) — still accepted. */
const YES_TOKEN_LEGACY = "YES_STRIPE_LIVE_EVENT_RESEND_EXISTING_PAYMENT";
/** V19 signed delivery — preferDirectFulfillment=false. */
const YES_TOKEN_V19 = "YES_STRIPE_LIVE_SIGNED_EVENT_RESEND_V19";

const DEFAULT_ORG = "32d748eb-9a66-4174-a416-18a813610d3e";
const DEFAULT_PRICE = "price_1Uh7ejJYPkrdM68VJQBydK4H";
const DEFAULT_PRODUCT = "prod_ViYmbLiCW9Ziyi";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Owner YES: resend existing LIVE paid Stripe events into APP webhook (signed).
 * No new Checkout / charge / refund / manual license.
 * V19 token forces signed delivery (preferDirectFulfillment=false).
 */
export async function POST(request: Request) {
  try {
    const runToken = process.env.AIPIFY_STRIPE_LIVE_EVENT_RESEND_RUN_TOKEN?.trim() ?? "";
    const authHeader = request.headers.get("authorization") ?? "";
    const bearer = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";

    let authorized = false;
    if (runToken && bearer && safeEqual(bearer, runToken)) {
      authorized = true;
    } else {
      const supabase = await createClient();
      const denied = await guardPrivilegedPlatformApi(supabase);
      if (denied) return denied;
      authorized = true;
    }
    if (!authorized) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      yes?: unknown;
      organizationId?: unknown;
      stripePriceId?: unknown;
      stripeProductId?: unknown;
      ensureWebhookDestination?: unknown;
      preferDirectFulfillment?: unknown;
    };
    const yes = typeof body.yes === "string" ? body.yes.trim() : "";
    const yesOk = yes === YES_TOKEN_V19 || yes === YES_TOKEN_LEGACY;
    if (!yesOk) {
      return NextResponse.json(
        { error: "yes_required", expected: [YES_TOKEN_V19, YES_TOKEN_LEGACY] },
        { status: 400 },
      );
    }

    const organizationId =
      typeof body.organizationId === "string" && body.organizationId.trim()
        ? body.organizationId.trim()
        : DEFAULT_ORG;
    const stripePriceId =
      typeof body.stripePriceId === "string" && body.stripePriceId.trim()
        ? body.stripePriceId.trim()
        : DEFAULT_PRICE;
    const stripeProductId =
      typeof body.stripeProductId === "string" && body.stripeProductId.trim()
        ? body.stripeProductId.trim()
        : DEFAULT_PRODUCT;

    // V19 signed YES: never create destination / never force direct fulfill.
    const signedOnly = yes === YES_TOKEN_V19;
    const preferDirectFulfillment = signedOnly
      ? false
      : body.preferDirectFulfillment === true;

    let destination: Awaited<ReturnType<typeof ensureAipifyStripeLiveWebhookDestination>> | null =
      null;
    let destinationError: {
      reason: string;
      message: string;
      missingPermission: string | null;
    } | null = null;

    const ensureDestination =
      !signedOnly && body.ensureWebhookDestination !== false;
    if (ensureDestination) {
      destination = await ensureAipifyStripeLiveWebhookDestination();
      if (!destination.ok) {
        destinationError = {
          reason: destination.reason,
          message: destination.message,
          missingPermission: destination.missingPermission,
        };
        destination = null;
      } else if (destination.signingSecret) {
        return NextResponse.json(
          {
            ok: false,
            stage: "webhook_destination",
            reason: "signing_secret_rotation_required",
            action: destination.action,
            endpoint: destination.endpoint,
            message:
              "New LIVE webhook endpoint created. Set Production STRIPE_WEBHOOK_SECRET then redeploy before event resend.",
          },
          { status: 409 },
        );
      }
    }

    const resend = await resendExistingLivePaymentEvents(
      {
        organizationId,
        stripePriceId,
        stripeProductId,
      },
      { preferDirectFulfillment },
    );

    if (!resend.ok) {
      return NextResponse.json(
        {
          ok: false,
          stage: "event_resend",
          reason: resend.reason,
          message: resend.message,
          missingPermission: resend.missingPermission,
          scanned: resend.scanned,
          webhookSecretPresent: resend.webhookSecretPresent ?? null,
          webhookSecretLooksValid: resend.webhookSecretLooksValid ?? null,
          preferDirectFulfillment,
          destination: destination && destination.ok
            ? { action: destination.action, endpoint: destination.endpoint }
            : null,
          destinationError,
        },
        {
          status:
            resend.reason === "permission_denied"
              ? 403
              : resend.reason === "no_matching_events"
                ? 404
                : 500,
        },
      );
    }

    return NextResponse.json({
      ok: true,
      yes,
      stage: "event_resend",
      mode: resend.mode,
      preferDirectFulfillment,
      destination: destination && destination.ok
        ? { action: destination.action, endpoint: destination.endpoint }
        : { configured: "we_1UhE4dJYPkrdM68VwTYx8GIB" },
      destinationError,
      matchedEventCount: resend.matchedEventCount,
      results: resend.results,
      webhookUrl: resend.webhookUrl,
      lifetimePreserved: true,
      noNewCharge: true,
    });
  } catch {
    return NextResponse.json({ error: "event_resend_failed" }, { status: 500 });
  }
}
