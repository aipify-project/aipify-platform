import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import { tenantHasActiveCommercialSalesPartnerLicense } from "@/lib/app-commerce/commercial-license-entitlement";
import { readKnownStripeBillingRefsForOrganization } from "@/lib/app-commerce/known-stripe-billing-refs";
import { listStripeSubscriptionBillingForCustomer } from "@/lib/app-commerce/stripe-hosted-invoices";
import { readStripeCustomerIdForAipifyCustomer } from "@/lib/app-commerce/stripe-payment-profile";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Authoritative SP commercial billing status from Stripe + Core license.
 * Does not mutate or replace Lifetime Unonight subscription rows.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const tenant = await resolveCommerceTenantContext(supabase);
  if (!tenant) {
    return NextResponse.json({ error: "tenant_unresolved" }, { status: 409 });
  }

  const commercialActive = await tenantHasActiveCommercialSalesPartnerLicense(
    supabase,
    tenant.organizationId
  );

  let stripeCustomerId: string | null = null;
  let subscriptions: Awaited<ReturnType<typeof listStripeSubscriptionBillingForCustomer>> = [];
  try {
    const admin = createServiceRoleClient();
    const lookupIds = [tenant.organizationId, tenant.customerId].filter(
      (id, index, all): id is string => Boolean(id) && all.indexOf(id) === index,
    );
    for (const aipifyCustomerId of lookupIds) {
      stripeCustomerId = await readStripeCustomerIdForAipifyCustomer({
        supabase: admin,
        aipifyCustomerId,
      });
      if (stripeCustomerId) break;
    }
    if (stripeCustomerId) {
      const known = await readKnownStripeBillingRefsForOrganization({
        supabase: admin,
        organizationId: tenant.organizationId,
        customerId: tenant.customerId ?? tenant.organizationId,
      });
      subscriptions = await listStripeSubscriptionBillingForCustomer({
        stripeCustomerId,
        knownSubscriptionIds: known.subscriptionIds,
      });
    }
  } catch {
    subscriptions = [];
  }

  const activeStripe = subscriptions.find((s) => s.status === "active" || s.status === "trialing");

  return NextResponse.json({
    organizationId: tenant.organizationId,
    commercialLicenseActive: commercialActive,
    stripeCustomerBound: Boolean(stripeCustomerId),
    subscriptionStatus: activeStripe?.status ?? (commercialActive ? "core_license_active" : "none"),
    nextBillingDate: activeStripe?.currentPeriodEnd ?? null,
    stripeSubscriptionId: activeStripe?.id ?? null,
    lifetimePreserved: true,
  });
}
