import { NextResponse } from "next/server";
import { interpretPublicCheckoutReturn } from "@/lib/global-checkout";

export const dynamic = "force-dynamic";

/**
 * Read-only activation status honesty endpoint.
 * Query session / checkout flags never activate a license.
 * Durable activation ledger requires separate Core YES — until then report pending/not verified.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const checkout = url.searchParams.get("checkout");
  const sessionId = url.searchParams.get("session_id") ?? url.searchParams.get("sessionId");
  const purchaseRef = url.searchParams.get("purchaseRef") ?? url.searchParams.get("purchase_ref");

  const interpreted = interpretPublicCheckoutReturn({
    queryCheckout: checkout,
    querySessionId: sessionId,
    // Without a verified webhook ledger row, payment is never true here.
    paymentVerifiedFromWebhook: false,
  });

  return NextResponse.json({
    ok: true,
    purchaseRef: purchaseRef && /^pcr_[a-f0-9]{20,64}$/i.test(purchaseRef) ? purchaseRef : null,
    licenseActive: interpreted.licenseActive,
    status: interpreted.status,
    reason: interpreted.reason,
    durableActivationStore: "not_wired_pending_core_yes",
    paymentVerified: false,
  });
}
