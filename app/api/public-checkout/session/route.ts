import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { loadAppCommerceCatalog } from "@/lib/app-commerce/load-catalog";
import { createClient } from "@/lib/supabase/server";
import {
  createPublicCheckoutSession,
  enforcePublicCheckoutRateLimit,
  type GlobalCheckoutBillingInterval,
  type GlobalCheckoutProductFamily,
  type PublicCheckoutClientRequest,
} from "@/lib/global-checkout";

export const dynamic = "force-dynamic";

const FAMILIES = new Set<GlobalCheckoutProductFamily>([
  "kompis_web",
  "sales_partner_commercial",
]);

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function ipHash(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/**
 * Public checkout entry — no APP login required.
 * Accepts product/plan/interval only. Rejects client price/tenant authority.
 * Guest Stripe session factory runs only when public checkout gate is open.
 */
export async function POST(request: Request) {
  try {
    const rate = await enforcePublicCheckoutRateLimit({ ipHash: ipHash(clientIp(request)) });
    if (!rate.ok) {
      if (rate.status === 429) {
        return NextResponse.json(
          { ok: false, error: "rate_limited", message: "Too many checkout attempts. Try again later." },
          { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: "rate_limit_unavailable",
          message: "Checkout protection is temporarily unavailable.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (
      body.amount != null ||
      body.clientClaimedAmount != null ||
      body.stripePriceId != null ||
      body.price_id != null ||
      body.clientClaimedStripePriceId != null ||
      body.tenantId != null ||
      body.organizationId != null ||
      body.clientClaimedTenantId != null ||
      body.offerId != null ||
      body.offer_id != null ||
      body.clientClaimedOfferId != null ||
      body.discount != null
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "client_price_rejected",
          message: "Client must not supply payment authority fields.",
        },
        { status: 400 }
      );
    }

    const productFamily = body.productFamily;
    const planKey = typeof body.planKey === "string" ? body.planKey.trim() : "";
    const interval = body.interval;
    const idempotencyKey =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey : "";

    if (
      typeof productFamily !== "string" ||
      !FAMILIES.has(productFamily as GlobalCheckoutProductFamily)
    ) {
      return NextResponse.json(
        { ok: false, error: "offer_required", message: "productFamily is required." },
        { status: 400 }
      );
    }
    if (!planKey) {
      return NextResponse.json(
        { ok: false, error: "offer_required", message: "planKey is required." },
        { status: 400 }
      );
    }
    if (interval !== "month" && interval !== "year") {
      return NextResponse.json(
        { ok: false, error: "interval_invalid", message: "interval must be month or year." },
        { status: 400 }
      );
    }

    const req: PublicCheckoutClientRequest = {
      productFamily: productFamily as GlobalCheckoutProductFamily,
      planKey,
      interval: interval as GlobalCheckoutBillingInterval,
      locale: typeof body.locale === "string" ? body.locale : undefined,
      idempotencyKey,
      emailHint: typeof body.emailHint === "string" ? body.emailHint : null,
      cancelPath: typeof body.cancelPath === "string" ? body.cancelPath : undefined,
    };

    let catalog;
    try {
      const supabase = await createClient();
      catalog = await loadAppCommerceCatalog({ supabase, billing: null });
    } catch {
      catalog = {
        source: "empty" as const,
        checkoutEnabled: false,
        productionCheckoutClosed: true as const,
        products: [],
        blockers: ["catalog_unavailable"],
      };
    }

    const origin =
      request.headers.get("origin") ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "https://app.aipify.ai";

    const salesLinkCode =
      typeof body.salesLinkCode === "string"
        ? body.salesLinkCode.trim().slice(0, 64)
        : typeof body.sales_link_code === "string"
          ? body.sales_link_code.trim().slice(0, 64)
          : null;

    const result = await createPublicCheckoutSession({
      request: req,
      catalog,
      origin,
      salesLinkCode,
    });

    if (!result.ok) {
      const status =
        result.error === "checkout_closed"
          ? 403
          : result.error === "offer_not_found" ||
              result.error === "offer_not_purchasable" ||
              result.error === "product_not_published"
            ? 404
            : result.error === "active_entitlement_exists"
              ? 409
              : result.error === "stripe_live_required" ||
                  result.error === "stripe_permission_denied"
                ? 403
                : 400;
      return NextResponse.json(result, { status });
    }

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    return NextResponse.json(
      { ok: false, error: "stripe_error", message },
      { status: 500 }
    );
  }
}
