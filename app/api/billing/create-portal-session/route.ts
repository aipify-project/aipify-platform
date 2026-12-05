import { NextResponse } from "next/server";
import { resolveStripeCustomerForBillingPortal } from "@/lib/app-commerce/resolve-stripe-portal-customer";
import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import { createStripePortalSession } from "@/lib/billing/stripe-client";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * APP Billing Portal session.
 * Stripe customer is resolved server-side from payment_profiles / payment_events
 * (service role, tenant-scoped) — same pattern as invoices-read.
 * Client body stripe_customer_id is ignored.
 */
export async function POST(request: Request) {
  try {
    const origin =
      request.headers.get("origin") ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";
    const returnUrl = `${origin}/app/account/subscription?tab=payment`;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", portal_ready: false, reason: "unauthorized" },
        { status: 401 },
      );
    }

    const tenant = await resolveCommerceTenantContext(supabase);
    if (!tenant?.organizationId) {
      return NextResponse.json(
        {
          error: "Tenant required",
          portal_ready: false,
          reason: "tenant_required",
          portal_url: null,
          demo_mode: false,
        },
        { status: 403 },
      );
    }

    const admin = createServiceRoleClient();
    const lookupIds = [tenant.organizationId, tenant.customerId].filter(
      (id, index, all): id is string => Boolean(id) && all.indexOf(id) === index,
    );

    let resolved: Awaited<ReturnType<typeof resolveStripeCustomerForBillingPortal>> | null =
      null;
    for (const aipifyCustomerId of lookupIds) {
      resolved = await resolveStripeCustomerForBillingPortal({
        supabase: admin,
        aipifyCustomerId,
      });
      if (resolved.ok) break;
    }

    if (!resolved || !resolved.ok) {
      return NextResponse.json(
        {
          error: "Payment portal is not ready for this workspace",
          portal_ready: false,
          reason: resolved && !resolved.ok ? resolved.reason : "stripe_customer_missing",
          portal_url: null,
          demo_mode: false,
        },
        { status: 409 },
      );
    }

    const portal = await createStripePortalSession({
      customerId: resolved.stripeCustomerId,
      returnUrl,
    });

    if (portal.demoMode || !portal.url) {
      return NextResponse.json(
        {
          error: "Stripe billing portal is not configured",
          portal_ready: false,
          reason: "stripe_not_configured",
          portal_url: null,
          demo_mode: true,
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      portal_url: portal.url,
      demo_mode: false,
      portal_ready: true,
      source: resolved.source,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create portal session";
    return NextResponse.json(
      {
        error: message,
        portal_ready: false,
        reason: "portal_session_failed",
        portal_url: null,
        demo_mode: false,
      },
      { status: 500 },
    );
  }
}
