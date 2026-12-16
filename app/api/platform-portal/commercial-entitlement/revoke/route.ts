import { NextResponse } from "next/server";
import { parsePlatformCustomerIdentityPayload } from "@/lib/platform-portal/customer-identity";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { createClient } from "@/lib/supabase/server";
import { getCanonicalProduct } from "@/lib/product-catalog/registry";
import { mapAdminGrantToCoreDispatch } from "@/lib/app-commerce/admin-grant-from-registry";

const headers = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PLATFORM ADMIN — revoke an administrative commercial product entitlement.
 * Super Admin only. Does not alter paid subscriptions. 0 NOK side effects.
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

    const profile = await getPlatformProfile(supabase);
    if (!profile || profile.role !== "super_admin") {
      return NextResponse.json(
        { error: "Forbidden — Super Admin required.", code: "super_admin_required" },
        { status: 403, headers },
      );
    }

    const body = (await request.json()) as {
      customerId?: string;
      organizationId?: string;
      productKey?: string;
      reason?: string;
      idempotencyKey?: string;
      confirmation?: boolean;
    };

    if (body.confirmation !== true) {
      return NextResponse.json(
        { error: "confirmation_required", code: "confirmation_required" },
        { status: 400, headers },
      );
    }

    const reason = (body.reason ?? "").trim();
    const idempotencyKey = (body.idempotencyKey ?? "").trim();
    if (reason.length < 8) {
      return NextResponse.json({ error: "reason_required", code: "reason_required" }, { status: 400, headers });
    }
    if (idempotencyKey.length < 8) {
      return NextResponse.json(
        { error: "idempotency_required", code: "idempotency_required" },
        { status: 400, headers },
      );
    }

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

    const productKey = (body.productKey ?? "").trim().toLowerCase();
    if (!productKey || !getCanonicalProduct(productKey)) {
      return NextResponse.json(
        { error: "product_unsupported", code: "product_unsupported" },
        { status: 400, headers },
      );
    }

    const dispatch = mapAdminGrantToCoreDispatch({
      productKey,
      planKey: "default",
      capacity: null,
      lifetime: false,
    });

    const { data, error } = await supabase.rpc("admin_revoke_commercial_product_entitlement", {
      p_organization_id: organizationId,
      p_product_key: dispatch.coreProductKey,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "revoke_failed", code: "revoke_failed" },
        { status: 400, headers },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        createsRevenue: false,
        organizationId,
        productKey,
        core: data,
      },
      { headers },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to revoke commercial entitlement.", code: "unknown" },
      { status: 500, headers },
    );
  }
}
