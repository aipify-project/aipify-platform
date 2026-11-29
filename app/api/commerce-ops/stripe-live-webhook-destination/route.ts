import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS,
  AIPIFY_STRIPE_LIVE_WEBHOOK_URL,
  ensureAipifyStripeLiveWebhookDestination,
} from "@/lib/app-commerce/stripe-live-webhook-destination";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";

const YES_TOKEN = "YES_STRIPE_LIVE_WEBHOOK_DESTINATION";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * One-shot / operator path to apply owner YES for LIVE webhook destination.
 * Auth: platform admin session (AAL2) OR Bearer run token (plain Production env).
 * Never logs signing secrets. Returns signingSecret once only when Stripe creates a new endpoint.
 */
export async function POST(request: Request) {
  try {
    const runToken = process.env.AIPIFY_STRIPE_LIVE_WEBHOOK_DESTINATION_RUN_TOKEN?.trim() ?? "";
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

    const body = (await request.json().catch(() => ({}))) as { yes?: unknown };
    const yes = typeof body.yes === "string" ? body.yes.trim() : "";
    if (yes !== YES_TOKEN) {
      return NextResponse.json(
        { error: "yes_required", expected: YES_TOKEN },
        { status: 400 }
      );
    }

    const result = await ensureAipifyStripeLiveWebhookDestination();
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: result.reason,
          message: result.message,
          missingPermission: result.missingPermission,
          targetUrl: AIPIFY_STRIPE_LIVE_WEBHOOK_URL,
          requiredEvents: AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS,
        },
        { status: result.reason === "permission_denied" ? 403 : 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      yes: YES_TOKEN,
      action: result.action,
      endpoint: result.endpoint,
      requiredEvents: AIPIFY_STRIPE_LIVE_WEBHOOK_EVENTS,
      otherLiveEndpoints: result.otherLiveEndpoints,
      // Only when Stripe minted a new endpoint secret — caller must set Production STRIPE_WEBHOOK_SECRET.
      signingSecret: result.signingSecret,
      signingSecretRequiredInVercel: Boolean(result.signingSecret),
      note:
        result.action === "created"
          ? "New endpoint created — update Production STRIPE_WEBHOOK_SECRET then redeploy before event resend."
          : "Existing endpoint URL reused — keep current Production STRIPE_WEBHOOK_SECRET unless Dashboard secret was rotated.",
    });
  } catch {
    return NextResponse.json({ error: "webhook_destination_failed" }, { status: 500 });
  }
}
