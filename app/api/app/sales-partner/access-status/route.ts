import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Diagnostic access status for Sales Partner APP gate.
 * Feature owner: CUSTOMER APP. Never returns secrets or cross-tenant data.
 * Helps distinguish wrong-tenant / unlicensed / transient Core failures.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, kind: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const access = await resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    });

    if (access.kind === "unauthorized") {
      return NextResponse.json({ ok: true, kind: "unauthorized" }, { headers: NO_STORE });
    }

    if (access.kind === "unavailable") {
      return NextResponse.json(
        {
          ok: true,
          kind: "unavailable",
          entitlementState: access.entitlementState,
          reasonCode: access.reason,
          guidance:
            access.reason === "partners_portal_temporarily_unavailable"
              ? "partner_portal_gate_transient"
              : access.reason === "commercial_lane_timeout" ||
                  access.reason === "service_role_unavailable" ||
                  access.reason === "rpc_error" ||
                  access.reason === "timeout"
                ? "core_license_read_transient"
                : "transient_or_unknown",
        },
        { headers: NO_STORE },
      );
    }

    if (access.kind === "denied") {
      return NextResponse.json(
        {
          ok: true,
          kind: "denied",
          entitlementState: access.entitlementState,
          reasonCode: access.reason,
          guidance:
            access.entitlementState === "UNLICENSED"
              ? "requires_tenant_commercial_or_csp"
              : "license_not_operational",
        },
        { headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        kind: "allowed",
        source: access.source,
        authorizedSources: access.authorizedSources,
        entitlementState: access.entitlementState,
        organizationIdPresent: Boolean(access.organizationId),
        programIdPresent: Boolean(access.programId),
        mayOperateCommercial: access.authorizedSources.includes("tenant_commercial"),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        kind: "unavailable",
        reasonCode: "panel_access_error",
        detail: err instanceof Error ? err.message : "access_status_failed",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
