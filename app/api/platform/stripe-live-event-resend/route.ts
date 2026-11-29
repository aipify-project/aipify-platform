import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { ensureAipifyStripeLiveWebhookDestination } from "@/lib/app-commerce/stripe-live-webhook-destination";
import { resendExistingLivePaymentEvents } from "@/lib/app-commerce/stripe-live-event-resend";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const YES_TOKEN = "YES_STRIPE_LIVE_EVENT_RESEND_EXISTING_PAYMENT";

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
    };
    const yes = typeof body.yes === "string" ? body.yes.trim() : "";
    if (yes !== YES_TOKEN) {
      return NextResponse.json({ error: "yes_required", expected: YES_TOKEN }, { status: 400 });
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

    let destination: Awaited<ReturnType<typeof ensureAipifyStripeLiveWebhookDestination>> | null =
      null;
    if (body.ensureWebhookDestination !== false) {
      destination = await ensureAipifyStripeLiveWebhookDestination();
      if (!destination.ok) {
        return NextResponse.json(
          {
            ok: false,
            stage: "webhook_destination",
            reason: destination.reason,
            message: destination.message,
            missingPermission: destination.missingPermission,
          },
          { status: destination.reason === "permission_denied" ? 403 : 500 }
        );
      }
      if (destination.signingSecret) {
        return NextResponse.json(
          {
            ok: false,
            stage: "webhook_destination",
            reason: "signing_secret_rotation_required",
            action: destination.action,
            endpoint: destination.endpoint,
            signingSecret: destination.signingSecret,
            message:
              "New LIVE webhook endpoint created. Set Production STRIPE_WEBHOOK_SECRET to returned signingSecret, redeploy, then re-run this YES.",
          },
          { status: 409 }
        );
      }
    }

    const resend = await resendExistingLivePaymentEvents({
      organizationId,
      stripePriceId,
      stripeProductId,
    });

    if (!resend.ok) {
      return NextResponse.json(
        {
          ok: false,
          stage: "event_resend",
          reason: resend.reason,
          message: resend.message,
          missingPermission: resend.missingPermission,
          scanned: resend.scanned,
          destination: destination && destination.ok
            ? { action: destination.action, endpoint: destination.endpoint }
            : null,
        },
        {
          status:
            resend.reason === "permission_denied"
              ? 403
              : resend.reason === "no_matching_events"
                ? 404
                : 500,
        }
      );
    }

    return NextResponse.json({
      ok: true,
      yes: YES_TOKEN,
      stage: "event_resend",
      destination: destination && destination.ok
        ? { action: destination.action, endpoint: destination.endpoint }
        : null,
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
