import { NextResponse } from "next/server";
import {
  buildAdminCommercialProvisionPlan,
  type AdminCommercialLicenseType,
  type AdminCommercialProvisionProductKey,
} from "@/lib/app-commerce/admin-commercial-provisioning";
import { parsePlatformCustomerIdentityPayload } from "@/lib/platform-portal/customer-identity";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PLATFORM ADMIN — dry-run commercial entitlement prepare only.
 * Never executes grants. Never creates Stripe artifacts.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403, headers });
    }

    const body = (await request.json()) as {
      customerId?: string;
      organizationId?: string;
      productKey?: string;
      licenseType?: string;
      capacity?: number | null;
      expiresAtIso?: string | null;
      lifetime?: boolean;
      reason?: string;
      idempotencyKey?: string;
      confirmation?: boolean;
    };

    let organizationId = (body.organizationId ?? "").trim();
    const customerId = (body.customerId ?? "").trim();
    if (!organizationId && customerId && UUID.test(customerId)) {
      const { data: identityData, error: identityError } = await supabase.rpc(
        "get_platform_portal_customer_identity",
        { p_customer_id: customerId },
      );
      if (identityError) {
        return NextResponse.json(
          { error: "Unable to resolve customer organization.", code: "identity_unavailable" },
          { status: 502, headers },
        );
      }
      const identity = parsePlatformCustomerIdentityPayload(identityData);
      organizationId = identity?.organizationId?.trim() ?? "";
    }
    if (!organizationId || !UUID.test(organizationId)) {
      return NextResponse.json(
        { error: "organization_required", code: "organization_required" },
        { status: 400, headers },
      );
    }

    const plan = buildAdminCommercialProvisionPlan({
      organizationId,
      productKey: (body.productKey ?? "") as AdminCommercialProvisionProductKey,
      licenseType: (body.licenseType ?? "admin_manual") as AdminCommercialLicenseType,
      capacity: body.capacity ?? null,
      expiresAtIso: body.expiresAtIso ?? null,
      lifetime: body.lifetime === true,
      reason: body.reason ?? "",
      idempotencyKey: body.idempotencyKey ?? "",
      confirmation: body.confirmation === true,
    });

    if ("ok" in plan && plan.ok === false) {
      return NextResponse.json(
        { error: plan.error, code: plan.error },
        { status: 400, headers },
      );
    }

    return NextResponse.json(plan, { headers });
  } catch {
    return NextResponse.json(
      { error: "Unable to prepare commercial entitlement plan.", code: "unknown" },
      { status: 500, headers },
    );
  }
}
