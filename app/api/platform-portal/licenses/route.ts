import { NextResponse } from "next/server";
import { parsePlatformLicensesOverview } from "@/lib/platform-portal/licenses-overview";
import { loadCustomerProductScopesForCustomers } from "@/lib/platform-portal/load-customer-360-scope";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized", 401);
    }

    const { data, error } = await supabase.rpc("get_platform_portal_licenses_overview");

    if (error) {
      const message = (error.message ?? "").toLowerCase();
      if (
        message.includes("platform portal access denied") ||
        message.includes("access denied") ||
        message.includes("not authorized") ||
        message.includes("permission") ||
        message.includes("forbidden")
      ) {
        return jsonError("Forbidden", 403);
      }

      return jsonError("Unable to load licenses overview.", 500);
    }

    const overview = parsePlatformLicensesOverview(data);
    try {
      const admin = createServiceRoleClient();
      const scopes = await loadCustomerProductScopesForCustomers(
        admin,
        overview.licenses
          .filter((license) => license.companyId)
          .map((license) => ({
            customerId: license.customerId,
            companyId: license.companyId as string,
          })),
      );
      overview.licenses = overview.licenses.map((license) => ({
        ...license,
        licensedProductKeys: scopes.get(license.customerId) ?? [],
      }));
    } catch {
      // License rows stay available. Product-module filter keys remain empty until the next successful read.
    }

    return NextResponse.json(overview, {
      headers: NO_STORE,
    });
  } catch {
    return jsonError("Unable to load licenses overview.", 500);
  }
}
