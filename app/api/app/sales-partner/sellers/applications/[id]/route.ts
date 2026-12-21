import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Authorized merchant application detail. Tenant and program come from the
 * signed-in commercial context. Gender is returned only on this detail read.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      return NextResponse.json({ error: "organization_required", ok: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", ok: false },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const applicationId = typeof id === "string" ? id.trim() : "";
    if (!UUID_RE.test(applicationId)) {
      return NextResponse.json({ ok: false, error: "application_id_required" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc(
      "get_own_tenant_sales_partner_seller_application_detail",
      { p_application_id: applicationId },
    );
    if (error) {
      const message = (error.message || "").toLowerCase();
      if (message.includes("does not exist") || message.includes("could not find")) {
        return NextResponse.json({
          ok: false,
          notice: "optional_fields_unavailable",
        });
      }
      return NextResponse.json({ ok: false, error: "application_detail_failed" }, { status: 400 });
    }

    const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    if (payload.ok !== true || !payload.application || typeof payload.application !== "object") {
      return NextResponse.json(
        { ok: false, error: typeof payload.reason === "string" ? payload.reason : "not_found" },
        { status: 404 },
      );
    }

    const row = payload.application as Record<string, unknown>;
    if (row.owner_tenant_id !== organizationId || row.program_id !== commercial.snapshot.program.programId) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      application: {
        id: row.id,
        applicantEmail: typeof row.applicant_email === "string" ? row.applicant_email : null,
        fullName: typeof row.full_name === "string" ? row.full_name : null,
        companyName: typeof row.company_name === "string" ? row.company_name : null,
        status: typeof row.status === "string" ? row.status : null,
        phone: typeof row.phone_number === "string" ? row.phone_number : null,
        country: typeof row.country === "string" ? row.country : null,
        address: typeof row.address === "string" ? row.address : null,
        website: typeof row.website === "string" ? row.website : null,
        salesBackground: typeof row.sales_background === "string" ? row.sales_background : null,
        gender: typeof row.gender === "string" ? row.gender : null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "application_detail_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "application_detail_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
