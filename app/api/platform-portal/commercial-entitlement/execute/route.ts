import { NextResponse } from "next/server";
import {
  buildAdminCommercialProvisionPlan,
  adminCommercialProvisionExecute,
} from "@/lib/app-commerce/admin-commercial-provisioning";
import { parsePlatformCustomerIdentityPayload } from "@/lib/platform-portal/customer-identity";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PLATFORM ADMIN — execute administrative commercial entitlement grant (0 NOK).
 * Requires authenticated Super Admin. Never creates Stripe artifacts or revenue.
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
      planKey?: string;
      licenseType?: string;
      capacity?: number | null;
      expiresAtIso?: string | null;
      lifetime?: boolean;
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
      productKey: (body.productKey ?? "").trim(),
      planKey: (body.planKey ?? "").trim() || "default",
      licenseType: (body.licenseType ?? "admin_manual").trim(),
      capacity: body.capacity ?? null,
      expiresAtIso: body.expiresAtIso ?? null,
      lifetime: body.lifetime === true,
      reason: body.reason ?? "",
      idempotencyKey: body.idempotencyKey ?? "",
      confirmation: true,
    });

    if ("ok" in plan && plan.ok === false) {
      return NextResponse.json({ error: plan.error, code: plan.error }, { status: 400, headers });
    }

    const execute = adminCommercialProvisionExecute(plan as Exclude<typeof plan, { ok: false }>);
    if (!execute.ok) {
      return NextResponse.json({ error: execute.error, code: execute.error }, { status: 403, headers });
    }

    const { data, error } = await supabase.rpc("admin_provision_commercial_entitlement", execute.coreArgs);
    if (error) {
      const message = error.message || "provision_failed";
      const code =
        message.includes("forbidden")
          ? "forbidden"
          : message.includes("design_pack")
            ? "design_pack_site_scope_required"
            : message.includes("product_unsupported")
              ? "product_unsupported"
              : "provision_failed";
      return NextResponse.json({ error: message, code }, { status: 400, headers });
    }

    const result = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    if (result.ok === false) {
      return NextResponse.json(
        {
          error: String(result.error ?? "provision_refused"),
          code: String(result.error ?? "provision_refused"),
          message: result.message ?? null,
          createsRevenue: false,
        },
        { status: 409, headers },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        createsRevenue: false,
        createsStripeArtifacts: false,
        organizationId,
        productKey: execute.productKey,
        planKey: execute.planKey,
        capacity: execute.capacity,
        lifetime: execute.lifetime,
        expiresAtIso: execute.expiresAtIso,
        idempotencyKey: execute.idempotencyKey,
        core: result,
      },
      { headers },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to execute commercial entitlement grant.", code: "unknown" },
      { status: 500, headers },
    );
  }
}
