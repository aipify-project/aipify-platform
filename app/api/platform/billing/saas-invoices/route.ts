import { buildPlatformSaasInvoiceRows } from "@/lib/platform-portal/saas-invoices-read";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform admin read of Stripe SaaS invoices known from Core payment_events.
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

    const rows = await buildPlatformSaasInvoiceRows({ events: events ?? [] });
    return NextResponse.json(
      {
        source: "stripe_hosted_from_payment_events",
        rows: rows.map((row) => ({
          id: row.id,
          number: row.number,
          status: row.status,
          currency: row.currency,
          amountMajor: row.amountMajor,
          issuedAt: row.issuedAt,
          paidAt: row.paidAt,
          organizationId: row.organizationId,
          providerEventId: row.providerEventId,
          provider: row.provider,
          documentUrl: row.hasPdf || row.hasHosted
            ? `/api/platform/billing/saas-invoices/${encodeURIComponent(row.id)}/document?kind=${
                row.hasPdf ? "pdf" : "hosted"
              }`
            : null,
          documentKind: row.hasPdf ? "pdf" : row.hasHosted ? "hosted" : null,
        })),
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
