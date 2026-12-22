import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import {
  FUTURE_PURCHASE_COMMISSION_CORE,
  emptyFuturePurchasePolicySnapshot,
  isFuturePurchaseCommissionModel,
  parseFuturePurchasePolicySnapshot,
} from "@/lib/sales-partner-commercial-product/future-purchase-commission-policy";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Merchant future-purchase commission policy.
 * Reads existing attribution-policy Core when present.
 * Writes stay fail-closed until the blocked SQL candidate is applied after exact YES.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;
    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json({ ok: false, error: "organization_required" }, { status: 403, headers: NO_STORE });
    }
    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json({ ok: false, error: "commercial_license_required" }, { status: 403, headers: NO_STORE });
    }

    const dedicated = await supabase.rpc(FUTURE_PURCHASE_COMMISSION_CORE.getMerchant, {
      p_program_key: "tenant_commercial",
    });
    if (!dedicated.error && dedicated.data) {
      const parsed = parseFuturePurchasePolicySnapshot(dedicated.data);
      return NextResponse.json(
        {
          ok: true,
          coreReady: true,
          economicActivation: parsed.economicActivation,
          futurePurchase: parsed,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const existing = await supabase.rpc("get_sales_partner_attribution_policy", {
      p_program_key: "tenant_commercial",
    });
    const parsed = existing.error
      ? emptyFuturePurchasePolicySnapshot()
      : parseFuturePurchasePolicySnapshot(existing.data);
    return NextResponse.json(
      {
        ok: true,
        coreReady: false,
        economicActivation: "not_activated",
        futurePurchase: parsed,
        notice: "future_purchase_policy_core_pending",
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[future-purchase-commission GET]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }
    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;
    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!isFuturePurchaseCommissionModel(body?.model)) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "invalid_future_purchase_model" },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(FUTURE_PURCHASE_COMMISSION_CORE.upsertMerchant, {
      p_program_key: "tenant_commercial",
      p_model: body.model,
      p_duration_value:
        typeof body.durationValue === "number" && Number.isInteger(body.durationValue)
          ? body.durationValue
          : null,
      p_duration_unit: typeof body.durationUnit === "string" ? body.durationUnit : null,
      p_duration_start: typeof body.durationStart === "string" ? body.durationStart : null,
      p_duration_open_ended: body.durationOpenEnded === true,
      p_renewal_choice: typeof body.renewalChoice === "string" ? body.renewalChoice : null,
      p_idempotency_key:
        typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : `future-purchase:${Date.now()}`,
    });
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          economicActivation: "not_activated",
          error: "future_purchase_policy_writer_not_activated",
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const parsed = parseFuturePurchasePolicySnapshot(data);
    return NextResponse.json(
      {
        ok: true,
        persisted: parsed.persisted,
        economicActivation: "not_activated",
        futurePurchase: parsed,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[future-purchase-commission POST]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}
