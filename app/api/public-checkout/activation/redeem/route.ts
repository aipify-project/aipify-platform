import { NextResponse } from "next/server";
import { decideActivationStep } from "@/lib/global-checkout/account-activation";
import { consumePublicCheckoutActivationToken } from "@/lib/global-checkout/activation-tokens";

export const dynamic = "force-dynamic";

/**
 * Consume a single-use activation token after verified payment.
 * Does not invent organizations. Existing-org attach requires authenticated authorization
 * (passed as flags from a future authenticated binder — rejected if claimed without auth).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rawToken = typeof body.token === "string" ? body.token.trim() : "";
    if (!rawToken.startsWith("act_")) {
      return NextResponse.json(
        { ok: false, error: "activation_token_invalid", message: "Activation token is invalid." },
        { status: 400 }
      );
    }

    // Client cannot claim org attach without server auth — always false here.
    const existingOrgAttachRequested = body.attachExistingOrganization === true;
    if (existingOrgAttachRequested) {
      return NextResponse.json(
        {
          ok: false,
          error: "activation_conflict",
          message:
            "Attaching a purchase to an existing organization requires authenticated authorization.",
        },
        { status: 401 }
      );
    }

    const consumed = await consumePublicCheckoutActivationToken({ rawToken });
    if (!consumed.ok) {
      const status =
        consumed.error === "activation_token_expired"
          ? 410
          : consumed.error === "activation_store_rpc_missing"
            ? 503
            : 400;
      return NextResponse.json(
        {
          ok: false,
          error: consumed.error,
          message: "Activation could not be completed.",
          durableActivationStore:
            consumed.error === "activation_store_rpc_missing" ? "not_applied" : "present_or_unknown",
        },
        { status }
      );
    }

    const decision = decideActivationStep({
      record: {
        purchaseRef: String(consumed.purchase.purchase_ref ?? ""),
        productFamily:
          consumed.purchase.product_family === "sales_partner_commercial"
            ? "sales_partner_commercial"
            : "kompis_web",
        planKey: String(consumed.purchase.plan_key ?? ""),
        paymentVerified: true,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        stripeInvoiceId: null,
        entitlementId: null,
        buyerKind: "new_customer",
        emailVerified: true,
        profileComplete: Boolean(consumed.purchase.company_name),
        organizationBound: Boolean(consumed.purchase.organization_id),
        status: "payment_received",
      },
      tokenValid: true,
      tokenExpired: false,
      emailControlProven: true,
      existingOrgAttachRequested: false,
      existingOrgAuthorized: false,
    });

    return NextResponse.json({
      ok: decision.ok,
      decision,
      purchase: {
        purchaseRef: consumed.purchase.purchase_ref,
        productFamily: consumed.purchase.product_family,
        productKey: consumed.purchase.product_key,
        planKey: consumed.purchase.plan_key,
        billingInterval: consumed.purchase.billing_interval,
        offerId: consumed.purchase.offer_id,
        companyName: consumed.purchase.company_name,
        status: consumed.purchase.status,
      },
      // Entitlement write / org create binder is a separate YES path.
      entitlementBound: false,
      organizationBound: Boolean(consumed.purchase.organization_id),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "stripe_error", message: "Activation failed." },
      { status: 500 }
    );
  }
}
