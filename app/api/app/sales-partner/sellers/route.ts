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
import { listTenantCommercialSellerMemberships } from "@/lib/sales-partner-commercial-product/seller-membership-list";

/**
 * List seller memberships for the authenticated commercial program.
 * Read uses LIVE Core memberships; never invents sellers.
 */
export async function GET(request: Request) {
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

    const programId = commercial.snapshot.program.programId;
    const listed = await listTenantCommercialSellerMemberships({
      organizationId,
      programId,
    });

    if (!listed) {
      return NextResponse.json({
        ok: true,
        program_id: programId,
        rows: [],
        counts: {
          active: null,
          invited: null,
          pendingApplication: null,
          waitlist: null,
          suspended: null,
        },
        notice: "membership_read_unavailable",
        empty_verified: false,
      });
    }

    const url = new URL(request.url);
    const tab = url.searchParams.get("tab");

    // Applications prefer dedicated Core application rows when the RPC exists.
    if (tab === "applications") {
      const { data: appsRpc, error: appsError } = await supabase.rpc(
        "list_sales_partner_seller_applications",
        { p_program_key: "tenant_commercial", p_status: "pending" },
      );
      if (!appsError && appsRpc && typeof appsRpc === "object") {
        const payload = appsRpc as {
          ok?: boolean;
          rows?: Array<{
            id?: string;
            applicant_email?: string | null;
            full_name?: string | null;
            company_name?: string | null;
            status?: string | null;
            created_at?: string | null;
          }>;
        };
        if (payload.ok !== false) {
          const applicationRows = (Array.isArray(payload.rows) ? payload.rows : []).map(
            (row) => ({
              membershipId: String(row.id ?? ""),
              applicationId: String(row.id ?? ""),
              sellerUserId: null as string | null,
              applicantEmail:
                typeof row.applicant_email === "string" ? row.applicant_email : null,
              fullName: typeof row.full_name === "string" ? row.full_name : null,
              companyName: typeof row.company_name === "string" ? row.company_name : null,
              role: "seller",
              status: "pending_application",
              updatedAt: typeof row.created_at === "string" ? row.created_at : null,
              source: "seller_applications" as const,
            }),
          );
          return NextResponse.json({
            ok: true,
            program_id: programId,
            rows: applicationRows,
            counts: {
              ...listed.counts,
              pendingApplication: applicationRows.length,
            },
            max_active_sellers: commercial.snapshot.maxActiveSellers,
            snapshot_active_seller_count: commercial.snapshot.activeSellerCount,
            capacity_source: "get_sales_partner_program_license_snapshot",
            empty_verified: true,
            notice: applicationRows.length === 0 ? "empty" : "populated",
            application_source: "list_sales_partner_seller_applications",
          });
        }
      }
    }

    if (tab === "invitations") {
      const { data: inviteRpc, error: inviteError } = await supabase.rpc(
        "list_sales_partner_seller_invitations",
        { p_status: "pending" },
      );
      if (!inviteError && inviteRpc && typeof inviteRpc === "object") {
        const payload = inviteRpc as {
          ok?: boolean;
          rows?: Array<{
            id?: string;
            invitee_email?: string | null;
            invitee_full_name?: string | null;
            status?: string | null;
            expires_at?: string | null;
            created_at?: string | null;
            delivery_status?: string | null;
          }>;
        };
        if (payload.ok !== false) {
          const invitationRows = (Array.isArray(payload.rows) ? payload.rows : []).map((row) => ({
            membershipId: String(row.id ?? ""),
            invitationId: String(row.id ?? ""),
            sellerUserId: null as string | null,
            applicantEmail:
              typeof row.invitee_email === "string" ? row.invitee_email : null,
            fullName:
              typeof row.invitee_full_name === "string" ? row.invitee_full_name : null,
            companyName: null as string | null,
            role: "seller",
            status: "invited",
            updatedAt:
              typeof row.created_at === "string"
                ? row.created_at
                : typeof row.expires_at === "string"
                  ? row.expires_at
                  : null,
            source: "seller_invitations" as const,
            deliveryStatus:
              typeof row.delivery_status === "string" ? row.delivery_status : null,
          }));
          return NextResponse.json({
            ok: true,
            program_id: programId,
            rows: invitationRows,
            counts: {
              ...listed.counts,
              invited: invitationRows.length,
            },
            max_active_sellers: commercial.snapshot.maxActiveSellers,
            snapshot_active_seller_count: commercial.snapshot.activeSellerCount,
            capacity_source: "get_sales_partner_program_license_snapshot",
            empty_verified: true,
            notice: invitationRows.length === 0 ? "empty" : "populated",
            invitation_source: "list_sales_partner_seller_invitations",
          });
        }
      }
    }

    let rows = listed.rows.filter((r) => r.role === "seller");
    if (tab === "active") rows = rows.filter((r) => r.status === "active");
    if (tab === "invitations") rows = rows.filter((r) => r.status === "invited");
    if (tab === "applications") {
      rows = rows.filter((r) => r.status === "pending_application");
    }
    if (tab === "suspended") rows = rows.filter((r) => r.status === "suspended");
    if (tab === "waitlist") rows = rows.filter((r) => r.status === "waitlist");

    return NextResponse.json({
      ok: true,
      program_id: programId,
      rows,
      counts: listed.counts,
      max_active_sellers: commercial.snapshot.maxActiveSellers,
      // Authoritative capacity — snapshot only (Y10A role_seller_active_only).
      snapshot_active_seller_count: commercial.snapshot.activeSellerCount,
      capacity_source: "get_sales_partner_program_license_snapshot",
      empty_verified: true,
      notice: rows.length === 0 ? "empty" : "populated",
      application_source: tab === "applications" ? "memberships_fallback" : undefined,
      invitation_source: tab === "invitations" ? "memberships_fallback" : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sellers_list_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "sellers_list_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
