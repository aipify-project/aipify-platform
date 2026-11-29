/**
 * Preview / Staging-only Stripe binding proof.
 * Retrieves price + product server-side and asserts livemode=false.
 * Never exposes Stripe secrets.
 */

import { NextResponse } from "next/server";
import { isAppCommerceTestCheckoutEnabled } from "@/lib/app-commerce/checkout-policy";
import {
  evaluateStarterStripeBindingProof,
  retrieveStripePriceProof,
  retrieveStripeProductProof,
  SALES_PARTNER_STARTER_STRIPE_BINDING,
} from "@/lib/app-commerce/stripe-retrieve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPreviewOrNonProduction(): boolean {
  const vercelEnv = process.env.VERCEL_ENV ?? "";
  if (vercelEnv === "production") return false;
  if (vercelEnv === "preview" || vercelEnv === "development") return true;
  return process.env.NODE_ENV !== "production";
}

export async function GET() {
  if (!isPreviewOrNonProduction()) {
    return NextResponse.json(
      { ok: false, error: "closed_in_production", paymentBlocked: true },
      { status: 403 },
    );
  }
  if (!isAppCommerceTestCheckoutEnabled()) {
    return NextResponse.json(
      {
        ok: false,
        error: "test_checkout_flag_off",
        paymentBlocked: true,
        hint: "Set APP_COMMERCE_TEST_CHECKOUT=1 on this Preview branch",
      },
      { status: 403 },
    );
  }

  const exp = SALES_PARTNER_STARTER_STRIPE_BINDING;
  const priceResult = await retrieveStripePriceProof({ priceId: exp.stripePriceId });
  if (!priceResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: priceResult.reason,
        message: "message" in priceResult ? priceResult.message : undefined,
        paymentBlocked: true,
        expected: exp,
      },
      { status: 503 },
    );
  }

  const productId = priceResult.price.productId ?? exp.stripeProductId;
  const productResult = await retrieveStripeProductProof({ productId });
  if (!productResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: productResult.reason,
        message: "message" in productResult ? productResult.message : undefined,
        paymentBlocked: true,
        price: {
          id: priceResult.price.id,
          livemode: priceResult.price.livemode,
          currency: priceResult.price.currency,
          unitAmount: priceResult.price.unitAmount,
        },
      },
      { status: 503 },
    );
  }

  const evaluation = evaluateStarterStripeBindingProof({
    price: priceResult.price,
    product: productResult.product,
  });

  if (!evaluation.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "binding_proof_failed",
        failures: evaluation.failures,
        paymentBlocked: true,
        price: {
          id: priceResult.price.id,
          livemode: priceResult.price.livemode,
          currency: priceResult.price.currency,
          unitAmount: priceResult.price.unitAmount,
          interval: priceResult.price.recurringInterval,
          taxBehavior: priceResult.price.taxBehavior,
          productId: priceResult.price.productId,
        },
        product: {
          id: productResult.product.id,
          livemode: productResult.product.livemode,
          active: productResult.product.active,
          name: productResult.product.name,
        },
      },
      { status: 422 },
    );
  }

  return NextResponse.json({
    ok: true,
    paymentAllowed: true,
    stripeMode: "test",
    livemode: false,
    binding: {
      productKey: exp.productKey,
      licenseLevelKey: exp.licenseLevelKey,
      offerId: exp.offerId,
      stripeProductId: productResult.product.id,
      stripePriceId: priceResult.price.id,
      currency: priceResult.price.currency,
      unitAmountMinor: priceResult.price.unitAmount,
      interval: priceResult.price.recurringInterval,
      taxBehavior: priceResult.price.taxBehavior ?? "exclusive",
      maxActiveSellers: exp.maxActiveSellers,
    },
    price: {
      id: priceResult.price.id,
      livemode: priceResult.price.livemode,
      active: priceResult.price.active,
    },
    product: {
      id: productResult.product.id,
      livemode: productResult.product.livemode,
      active: productResult.product.active,
      name: productResult.product.name,
    },
  });
}
