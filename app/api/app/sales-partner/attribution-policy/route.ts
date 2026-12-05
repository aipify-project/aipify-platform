import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { defaultCicAttributionPolicyProposal } from "@/lib/commerce-integration-center/attribution-policy";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Attribution policy proposal read/update.
 * ECONOMIC_ACTIVATION remains not_activated — Core RPC enforces the same lock when applied.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: NO_STORE });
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

    const { data, error } = await supabase.rpc("get_sales_partner_attribution_policy", {
      p_program_key: "tenant_commercial",
    });
    if (error) {
      const proposal = defaultCicAttributionPolicyProposal();
      return NextResponse.json(
        {
          ok: true,
          coreReady: false,
          economicActivation: "not_activated",
          policy: proposal,
          notice: "attribution_policy_core_pending",
        },
        { status: 200, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { ok: true, coreReady: true, ...(data as object) },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[attribution-policy GET]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: NO_STORE });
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
    const touchModel =
      body?.touchModel === "first_eligible_click" ? "first_eligible_click" : "last_eligible_click";
    const windowDays =
      typeof body?.windowDays === "number" && Number.isInteger(body.windowDays)
        ? body.windowDays
        : null;
    const notes = typeof body?.notes === "string" ? body.notes : null;
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : `attr-policy:${Date.now()}`;

    // Never accept economic activation from client.
    const { data, error } = await supabase.rpc("upsert_sales_partner_attribution_policy", {
      p_program_key: "tenant_commercial",
      p_touch_model: touchModel,
      p_window_days: windowDays,
      p_notes: notes,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          economicActivation: "not_activated",
          error: "attribution_policy_writer_not_activated",
          proposal: defaultCicAttributionPolicyProposal({ touchModel, windowDays }),
        },
        { status: 403, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { ok: true, ...(data as object), economicActivation: "not_activated" },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[attribution-policy POST]", error);
    return NextResponse.json({ ok: false, error: "unexpected_error" }, { status: 500, headers: NO_STORE });
  }
}
