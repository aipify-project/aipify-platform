import { buildCommerceInvoiceReadModel } from "@/lib/app-commerce/invoices-read";
import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import { listStripeHostedInvoicesForCustomer } from "@/lib/app-commerce/stripe-hosted-invoices";
import { readStripeCustomerIdForAipifyCustomer } from "@/lib/app-commerce/stripe-payment-profile";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Tenant-scoped invoice/receipt read model.
 * Does not invent PDFs. Uses Stripe hosted invoice_pdf when payment_profiles
 * has a Stripe cus_* bound for the resolved Aipify customer.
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
      },
      { status: 200 },
    );
  }

  let stripeHostedInvoices: Awaited<ReturnType<typeof listStripeHostedInvoicesForCustomer>> = [];
  if (tenant.customerId) {
    try {
      const admin = createServiceRoleClient();
      const stripeCustomerId = await readStripeCustomerIdForAipifyCustomer({
        supabase: admin,
        aipifyCustomerId: tenant.customerId,
      });
      if (stripeCustomerId) {
        stripeHostedInvoices = await listStripeHostedInvoicesForCustomer({
          stripeCustomerId,
          limit: 24,
        });
      }
    } catch {
      stripeHostedInvoices = [];
    }
  }

  const model = buildCommerceInvoiceReadModel({
    stripeHostedInvoices,
    platformInvoicesAvailable: Boolean(tenant.customerId) && stripeHostedInvoices.length === 0,
  });

  return NextResponse.json({
    ...model,
    tenantResolved: true,
    organizationId: tenant.organizationId,
  });
}
