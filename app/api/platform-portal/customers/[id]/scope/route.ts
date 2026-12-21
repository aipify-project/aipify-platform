import { NextResponse } from "next/server";
import {
  loadCustomerMembershipSummary,
  loadCustomerProductScope,
  loadCustomerPersonalSellerScope,
  loadCustomerSalesPartnerScope,
  loadCustomerSalesScope,
  loadCustomerSupportScope,
} from "@/lib/platform-portal/load-customer-360-scope";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const customerId = (id ?? "").trim();
    if (!UUID_REGEX.test(customerId)) {
      return jsonError("Invalid customer id.", 400);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return jsonError("Unauthorized", 401);

    const profile = await getPlatformProfile(supabase);
    if (!profile) return jsonError("Forbidden", 403);

    const { data, error } = await supabase.rpc("get_platform_portal_customer_detail", {
      p_customer_id: customerId,
    });
    if (error) {
      const message = (error.message ?? "").toLowerCase();
      if (
        message.includes("access denied") ||
        message.includes("not authorized") ||
        message.includes("permission") ||
        message.includes("forbidden")
      ) {
        return jsonError("Forbidden", 403);
      }
      return jsonError("Unable to load customer scope.", 500);
    }
    if (data == null) return jsonError("Customer not found.", 404);

    const admin = createServiceRoleClient();
    const [memberships, products, salesPartner, support, sales, personalSeller] = await Promise.all([
      loadCustomerMembershipSummary(admin, customerId),
      loadCustomerProductScope(admin, customerId),
      loadCustomerSalesPartnerScope(admin, customerId),
      loadCustomerSupportScope(admin, customerId),
      loadCustomerSalesScope(admin, customerId),
      loadCustomerPersonalSellerScope(admin, customerId),
    ]);

    return NextResponse.json(
      { memberships, products, salesPartner, support, sales, personalSeller },
      { headers: NO_STORE },
    );
  } catch {
    return jsonError("Unable to load customer scope.", 500);
  }
}
