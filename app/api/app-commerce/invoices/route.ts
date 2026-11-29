import { buildCommerceInvoiceReadModel } from "@/lib/app-commerce/invoices-read";
import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Tenant-scoped invoice/receipt read model.
 * Does not invent PDFs. Reports honest blockers when Stripe hosted invoices
 * are not yet bridged for the resolved tenant.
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

  // Stripe hosted invoice list requires customer Stripe id mapping — absent → honest blocker.
  // Never synthesize amounts from UI state.
  const model = buildCommerceInvoiceReadModel({
    stripeHostedInvoices: [],
    platformInvoicesAvailable: Boolean(tenant.customerId),
  });

  return NextResponse.json({
    ...model,
    tenantResolved: true,
    organizationId: tenant.organizationId,
    // organizationId is the caller's resolved tenant — safe for same-origin session UI.
  });
}
