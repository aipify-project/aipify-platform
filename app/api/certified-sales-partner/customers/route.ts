import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  countCspPartnerUniqueCustomers,
  createCspListClient,
  CspScopedReadError,
  loadCspPartnerCustomers,
  loadCspPartnerLeads,
  resolveCspPartnerScope,
} from "@/lib/certified-sales-partner/partner-scoped-read";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Partner's own qualified-sale rows plus a distinct customer count.
 * `customers` stays the sale-row list. `unique_customer_count` is distinct
 * non-rejected customer organisations and never includes organisation ids.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });

    const scope = await resolveCspPartnerScope(user.id);
    if (!scope.ok) {
      if (scope.reason === "partner_not_found") {
        return NextResponse.json(
          { found: false, backend_ready: true, error: "partner_not_found" },
          { status: 404, headers: NO_STORE },
        );
      }
      if (scope.reason === "partner_not_active") {
        return NextResponse.json({ error: "partner_not_active" }, { status: 403, headers: NO_STORE });
      }
      return NextResponse.json({ error: "customers_load_failed" }, { status: 500, headers: NO_STORE });
    }

    try {
      const client = createCspListClient();
      const [customers, uniqueCustomerCount, attributedCustomers] = await Promise.all([
        loadCspPartnerCustomers(client, scope.partnerId),
        countCspPartnerUniqueCustomers(client, scope.partnerId),
        loadCspPartnerLeads(client, scope.partnerId),
      ]);
      return NextResponse.json(
        {
          found: true,
          customers,
          unique_customer_count: uniqueCustomerCount,
          attributed_customers: attributedCustomers,
          attributed_customer_count: attributedCustomers.length,
        },
        { headers: NO_STORE },
      );
    } catch (error) {
      if (error instanceof CspScopedReadError && error.kind === "not_applied") {
        return NextResponse.json(
          { found: false, backend_ready: false, error: "csp_backend_not_applied", detail: null },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json({ error: "customers_load_failed" }, { status: 500, headers: NO_STORE });
    }
  } catch {
    return NextResponse.json({ error: "customers_load_failed" }, { status: 500, headers: NO_STORE });
  }
}
