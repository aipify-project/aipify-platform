import { readKnownStripeBillingRefsForOrganization } from "@/lib/app-commerce/known-stripe-billing-refs";
import { resolveCommerceTenantContext } from "@/lib/app-commerce/resolve-tenant";
import {
  listStripeHostedInvoicesForCustomer,
  retrieveStripeHostedInvoiceById,
  selectStripeInvoiceDocumentUrl,
} from "@/lib/app-commerce/stripe-hosted-invoices";
import { readStripeCustomerIdForAipifyCustomer } from "@/lib/app-commerce/stripe-payment-profile";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type RouteContext = {
  params: Promise<{ invoiceId: string }>;
};

/**
 * Authenticated tenant-bound document access for Stripe invoice PDF / hosted page / charge receipt.
 * Never accepts arbitrary invoice IDs outside the caller's verified Stripe customer binding.
 * Does not invent or rewrite Stripe accounting PDFs. Redirects to a freshly retrieved Stripe URL.
 *
 * kind=pdf on paid invoices prefers Charge receipt_url (payment proof).
 * kind=invoice always selects invoice_pdf (original invoice document).
 * kind=receipt selects receipt_url when available.
 */
export async function GET(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const { invoiceId: rawId } = await context.params;
  const invoiceId = typeof rawId === "string" ? rawId.trim() : "";
  if (!invoiceId.startsWith("in_")) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }

  const url = new URL(request.url);
  const kindRaw = (url.searchParams.get("kind") ?? "pdf").trim().toLowerCase();
  const kind =
    kindRaw === "hosted" || kindRaw === "receipt" || kindRaw === "invoice" || kindRaw === "pdf"
      ? kindRaw
      : null;
  if (!kind) {
    return NextResponse.json({ error: "invalid_kind" }, { status: 400, headers: NO_STORE });
  }

  const tenant = await resolveCommerceTenantContext(supabase);
  if (!tenant) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  try {
    const admin = createServiceRoleClient();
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
    if (!stripeCustomerId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const known = await readKnownStripeBillingRefsForOrganization({
      supabase: admin,
      organizationId: tenant.organizationId,
      customerId: tenant.customerId ?? tenant.organizationId,
    });

    // Authorize: invoice must belong to this Stripe customer (list/known merge).
    const authorized = await listStripeHostedInvoicesForCustomer({
      stripeCustomerId,
      limit: 50,
      knownInvoiceIds: [...new Set([...known.invoiceIds, invoiceId])],
    });
    const matched = authorized.find((invoice) => invoice.id === invoiceId);
    if (!matched) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    // Refresh provider document URL — never reuse a stale client-held signed URL.
    const fresh = (await retrieveStripeHostedInvoiceById({ invoiceId })) ?? matched;
    const invoiceCustomer =
      typeof (fresh as { customer?: unknown }).customer === "string"
        ? String((fresh as { customer?: string }).customer)
        : null;
    if (invoiceCustomer && invoiceCustomer !== stripeCustomerId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const target = selectStripeInvoiceDocumentUrl({ invoice: fresh, kind });

    if (!target) {
      return NextResponse.json(
        { error: "document_unavailable" },
        { status: 404, headers: NO_STORE },
      );
    }

    return NextResponse.redirect(target, { status: 302, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "document_unavailable" }, { status: 502, headers: NO_STORE });
  }
}
