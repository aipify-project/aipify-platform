import { NextResponse } from "next/server";
import { parsePlatformCustomerSuccessOverview } from "@/lib/platform-portal/customer-success";
import { loadCustomerRegistryCounts } from "@/lib/platform-portal/load-customer-360-scope";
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

    const { data, error } = await supabase.rpc(
      "get_platform_portal_customer_success_overview",
    );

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

      return jsonError("Unable to load customer success overview.", 500);
    }

    const overview = parsePlatformCustomerSuccessOverview(data);
    try {
      const admin = createServiceRoleClient();
      const counts = await loadCustomerRegistryCounts(
        admin,
        overview.customers
          .filter((customer) => customer.companyId)
          .map((customer) => ({
            customerId: customer.customerId,
            companyId: customer.companyId as string,
          })),
      );
      overview.customers = overview.customers.map((customer) => {
        const scoped = counts.get(customer.customerId);
        if (!scoped) return customer;
        return {
          ...customer,
          registeredUsers: Number.isFinite(scoped.memberCount)
            ? scoped.memberCount
            : customer.registeredUsers,
          support: {
            ...customer.support,
            openCount: Number.isFinite(scoped.openSupportCount)
              ? scoped.openSupportCount
              : customer.support.openCount,
          },
        };
      });
    } catch {
      // Success overview stays available. Counts fall back to the Core payload.
    }

    return NextResponse.json(overview, {
      headers: NO_STORE,
    });
  } catch {
    return jsonError("Unable to load customer success overview.", 500);
  }
}
