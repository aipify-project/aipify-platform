import { buildCommerceInvoiceReadModel } from "@/lib/app-commerce/invoices-read";
import { readKnownStripeBillingRefsForOrganization } from "@/lib/app-commerce/known-stripe-billing-refs";
import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import {
  listStripeHostedInvoicesForCustomer,
  listStripeSubscriptionBillingForCustomer,
} from "@/lib/app-commerce/stripe-hosted-invoices";
import { readStripeCustomerIdForAipifyCustomer } from "@/lib/app-commerce/stripe-payment-profile";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Tenant-scoped invoice/receipt read model.
 * Does not invent PDFs. Uses Stripe hosted invoice_pdf when payment_profiles
 * has a Stripe cus_* bound for the resolved Aipify customer/org.
 * Falls back to known invoice ids from Core payment_events for this org.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const tenant = await resolveCommerceTenantContext(supabase);
  if (!tenant) {
    return NextResponse.json(
      {
        available: false,
        source: "none",
        invoices: [],
        blocker: "tenant_unresolved",
        nextBillingDate: null,
        subscriptionStatus: null,
      },
      { status: 200 },
    );
  }

  let stripeHostedInvoices: Awaited<ReturnType<typeof listStripeHostedInvoicesForCustomer>> = [];
  let nextBillingDate: string | null = null;
  let subscriptionStatus: string | null = null;
  let stripeSubscriptionId: string | null = null;
  let cancelAtPeriodEnd = false;
  let stripeCustomerBound = false;
  try {
    const admin = createServiceRoleClient();
    // payment_profiles.customer_id may be org id or customers.id — try both, never cross-tenant.
    const lookupIds = [tenant.organizationId, tenant.customerId].filter(
      (id, index, all): id is string => Boolean(id) && all.indexOf(id) === index,
    );
    let stripeCustomerId: string | null = null;
    for (const aipifyCustomerId of lookupIds) {
      stripeCustomerId = await readStripeCustomerIdForAipifyCustomer({
        supabase: admin,
        aipifyCustomerId,
      });
      if (stripeCustomerId) break;
    }
    stripeCustomerBound = Boolean(stripeCustomerId);

    const known = await readKnownStripeBillingRefsForOrganization({
      supabase: admin,
      organizationId: tenant.organizationId,
      customerId: tenant.customerId ?? tenant.organizationId,
    });

    if (stripeCustomerId) {
      stripeHostedInvoices = await listStripeHostedInvoicesForCustomer({
        stripeCustomerId,
        limit: 24,
        knownInvoiceIds: known.invoiceIds,
      });
      const subscriptions = await listStripeSubscriptionBillingForCustomer({
        stripeCustomerId,
        knownSubscriptionIds: known.subscriptionIds,
      });
      const active = subscriptions.find((s) => s.status === "active" || s.status === "trialing");
      nextBillingDate = active?.currentPeriodEnd ?? null;
      subscriptionStatus = active?.status ?? null;
      stripeSubscriptionId = active?.id ?? null;
      cancelAtPeriodEnd = active?.cancelAtPeriodEnd === true;
    }
  } catch {
    return NextResponse.json(
      {
        available: false,
        source: "none",
        invoices: [],
        blocker: "stripe_read_failed",
        nextBillingDate: null,
        subscriptionStatus: null,
        tenantResolved: true,
      },
      { status: 503 },
    );
  }

  const model = buildCommerceInvoiceReadModel({
    stripeHostedInvoices,
    platformInvoicesAvailable: Boolean(tenant.customerId) && stripeHostedInvoices.length === 0,
  });

  return NextResponse.json({
    ...model,
    tenantResolved: true,
    organizationId: tenant.organizationId,
    stripeCustomerBound,
    // Sales Partner Stripe subscription renewal — distinct from Lifetime APP license.
    nextBillingDate,
    subscriptionStatus,
    stripeSubscriptionId,
    cancelAtPeriodEnd,
    lifetimePreserved: true,
    productFamily: "sales_partner_stripe",
  });
}
