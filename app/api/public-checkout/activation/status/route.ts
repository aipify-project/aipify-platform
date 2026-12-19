import { NextResponse } from "next/server";
import { interpretPublicCheckoutReturn } from "@/lib/global-checkout";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

/**
 * Read-only activation status honesty endpoint.
 * Query session / checkout flags never activate a license.
 * Payment is true only when the canonical purchase store confirms it.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const checkout = url.searchParams.get("checkout");
  const sessionId = url.searchParams.get("session_id") ?? url.searchParams.get("sessionId");
  const purchaseRef = url.searchParams.get("purchaseRef") ?? url.searchParams.get("purchase_ref");
  const safeRef = purchaseRef && /^pcr_[a-f0-9]{20,64}$/i.test(purchaseRef) ? purchaseRef : null;

  let paymentVerified = false;
  let durableStatus: string | null = null;
  let store: "present" | "not_applied" | "unavailable" = "unavailable";

  if (safeRef) {
    try {
      const supabase = createServiceRoleClient();
      const { data, error } = await supabase
        .from("public_checkout_purchases")
        .select("payment_verified, status")
        .eq("purchase_ref", safeRef)
        .maybeSingle();
      if (error) {
        store = error.message.toLowerCase().includes("does not exist") ? "not_applied" : "unavailable";
      } else {
        store = "present";
        paymentVerified = data?.payment_verified === true;
        durableStatus = typeof data?.status === "string" ? data.status : null;
      }
    } catch {
      store = "unavailable";
    }
  }

  const interpreted = interpretPublicCheckoutReturn({
    queryCheckout: checkout,
    querySessionId: sessionId,
    paymentVerifiedFromWebhook: paymentVerified,
  });

  return NextResponse.json({
    ok: true,
    purchaseRef: safeRef,
    licenseActive: false,
    status: durableStatus ?? interpreted.status,
    reason: interpreted.reason,
    durableActivationStore: store,
    paymentVerified,
  });
}
