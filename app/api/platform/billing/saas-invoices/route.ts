import { buildPlatformSaasInvoiceRowsFromCore } from "@/lib/platform-portal/saas-invoices-read";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform admin read of Stripe SaaS invoices known from Core payment_events.
 * Core projection only (no Stripe API on list). Document download stays on existing gated route.
 * Complements list_platform_invoices (manual/enterprise). No invented documents.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", code: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }
    const profile = await getPlatformProfile(supabase);
    if (!profile) {
      return NextResponse.json(
        { error: "Forbidden", code: "forbidden" },
        { status: 403, headers: NO_STORE },
      );
    }

    const admin = createServiceRoleClient();
    const { data: events, error } = await admin
      .from("payment_events")
      .select("provider_event_id, status, event_type, customer_id, raw_payload, created_at")
      .eq("provider", "stripe")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      return NextResponse.json(
        { error: "Unable to load SaaS invoices." },
        { status: 500, headers: NO_STORE },
      );
    }

    const rows = buildPlatformSaasInvoiceRowsFromCore({ events: events ?? [] });

    const orgIds = Array.from(
      new Set(rows.map((row) => row.organizationId).filter(Boolean) as string[]),
    );
    const customerById = new Map<
      string,
      { companyName: string | null; customerNumber: string | null }
    >();
    if (orgIds.length > 0) {
      const { data: customers } = await admin
        .from("customers")
        .select("id, company_name, customer_number")
        .in("id", orgIds);
      for (const customer of customers ?? []) {
        if (typeof customer.id !== "string") continue;
        customerById.set(customer.id, {
          companyName:
            typeof customer.company_name === "string" ? customer.company_name : null,
          customerNumber:
            typeof customer.customer_number === "string" ? customer.customer_number : null,
        });
      }
    }

    return NextResponse.json(
      {
        source: "core_payment_events",
        rows: rows.map((row) => {
          const customer = row.organizationId
            ? customerById.get(row.organizationId)
            : undefined;
          return {
            id: row.id,
            number: row.number,
            status: row.status,
            currency: row.currency,
            amountMajor: row.amountMajor,
            issuedAt: row.issuedAt,
            paidAt: row.paidAt,
            organizationId: row.organizationId,
            customerName: customer?.companyName ?? null,
            customerNumber: customer?.customerNumber ?? null,
            providerEventId: row.providerEventId,
            provider: row.provider,
            // On-demand document retrieve via existing gated route (not Stripe list enrichment).
            documentUrl: `/api/platform/billing/saas-invoices/${encodeURIComponent(row.id)}/document?kind=${
              row.documentKind ?? "receipt"
            }`,
            documentKind: row.documentKind ?? "receipt",
            documentSource: row.documentSource,
            documentUnavailableReason: row.documentUnavailableReason,
          };
        }),
        refreshedAt: new Date().toISOString(),
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load SaaS invoices." },
      { status: 500, headers: NO_STORE },
    );
  }
}
