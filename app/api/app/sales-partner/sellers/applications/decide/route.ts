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
import { SELLER_APPLICATION_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/seller-membership-list";
import { deliverGpSellerConfirmationEmail } from "@/lib/growth-partner-signup/confirmation-email";
import { publicSellerDecisionEmailKind } from "@/lib/growth-partner-signup/decision-email-kind";

/**
 * Approve or decline a merchant seller application via Core
 * `decide_sales_partner_seller_application`. Fail-closed until writer flag YES.
 * Approve relies on Core membership activation. Client seller IDs are ignored.
 * Feature owner: CUSTOMER APP (Agent 2 UI lifecycle) — Core writer remains Agent 4.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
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

    const body = (await request.json().catch(() => null)) as {
      applicationId?: unknown;
      decision?: unknown;
      confirmation?: unknown;
      sellerUserId?: unknown;
      idempotencyKey?: unknown;
    } | null;

    const applicationId =
      typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    const decisionRaw =
      typeof body?.decision === "string" ? body.decision.trim().toLowerCase() : "";
    const decision =
      decisionRaw === "approved" || decisionRaw === "approve"
        ? "approved"
        : decisionRaw === "declined" || decisionRaw === "reject" || decisionRaw === "rejected"
          ? "declined"
          : null;
    const confirmation = body?.confirmation === true;
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : crypto.randomUUID();

    if (!applicationId) {
      return NextResponse.json({ ok: false, error: "application_id_required" }, { status: 400 });
    }
    if (!decision) {
      return NextResponse.json({ ok: false, error: "invalid_decision" }, { status: 400 });
    }
    if (!confirmation) {
      return NextResponse.json({ ok: false, error: "confirmation_required" }, { status: 400 });
    }

    if (!SELLER_APPLICATION_WRITES_ACTIVATED) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "seller_application_writer_not_activated",
        decision,
        writesActivated: false,
      });
    }

    const { data, error } = await supabase.rpc("decide_sales_partner_seller_application", {
      p_application_id: applicationId,
      p_decision: decision,
      p_confirmation: true,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      console.error("[sales-partner/sellers/applications/decide]", error.message);
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "seller_application_core_writer_pending",
        error: "seller_application_decide_failed",
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      application?: { id?: string; status?: string };
    } | null;

    const membership = (data as {
      membership?: { status?: string; waitlisted?: boolean; seller_user_id?: string | null };
    } | null)?.membership;
    const waitlisted =
      membership?.waitlisted === true || membership?.status === "waitlist";
    const seatActivated = membership?.status === "active";
    const seatNotice = waitlisted
      ? "waitlisted"
      : decision === "approved" && payload?.ok && payload?.persisted && !seatActivated
        ? membership?.status === "pending_user"
          ? "seller_auth_user_pending"
          : "seat_activation_not_persisted"
        : null;

    let emailDelivery: { attempted: boolean; outcome: string } = {
      attempted: false,
      outcome: "not_attempted",
    };
    if (payload?.ok && payload.persisted) {
      const kind = publicSellerDecisionEmailKind(decision === "declined" ? "rejected" : decision);
      const { data: appRow } = await supabase
        .from("sales_partner_seller_applications")
        .select("applicant_email, full_name, accepted_terms_locale")
        .eq("id", applicationId)
        .eq("owner_tenant_id", organizationId)
        .maybeSingle();
      const applicantEmail =
        appRow && typeof appRow.applicant_email === "string" ? appRow.applicant_email.trim() : "";
      let recruitingCompany = "Sales Partner program";
      try {
        const { createServiceRoleClient } = await import("@/lib/supabase/service-role");
        const admin = createServiceRoleClient();
        const customer = await admin
          .from("customers")
          .select("company_name")
          .eq("id", organizationId)
          .maybeSingle();
        if (typeof customer.data?.company_name === "string" && customer.data.company_name.trim()) {
          recruitingCompany = customer.data.company_name.trim();
        }
      } catch {
        recruitingCompany = "Sales Partner program";
      }
      if (kind && applicantEmail) {
        const receipt = await deliverGpSellerConfirmationEmail({
          kind,
          to: applicantEmail,
          locale:
            appRow && typeof appRow.accepted_terms_locale === "string"
              ? appRow.accepted_terms_locale.trim()
              : "",
          vars: {
            name: appRow && typeof appRow.full_name === "string" ? appRow.full_name : null,
            recruitingCompany,
            status: kind === "application_approved" ? "approved" : "rejected",
          },
          idempotencyKey: `merchant-decision-${applicationId}-${kind}-${idempotencyKey}`,
        });
        emailDelivery = { attempted: true, outcome: receipt.outcome };
      } else {
        emailDelivery = { attempted: false, outcome: applicantEmail ? "no_mail_for_status" : "no_email" };
      }
    }

    return NextResponse.json({
      ok: Boolean(payload?.ok),
      persisted: Boolean(payload?.persisted),
      decision,
      reason: payload?.reason,
      application: payload?.application ?? null,
      seatActivated,
      seatNotice,
      writesActivated: true,
      email_delivery: emailDelivery,
      result: data,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "application_decide_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_application_decide_failed", access_state, ok: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
