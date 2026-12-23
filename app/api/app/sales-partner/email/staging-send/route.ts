import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED,
  salesPartnerEmailSendGates,
} from "@/lib/sales-partner-commercial-product";

export const dynamic = "force-dynamic";

/**
 * Staging send — always fail-closed until separate owner YES.
 * Never invents transport accept; never mass-mails; never creates users.
 */
export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    if (!SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED) {
      return NextResponse.json(
        {
          ok: false,
          error: "staging_send_not_activated",
          deliveryStatus: "blocked_send_not_activated",
          gates: salesPartnerEmailSendGates(),
        },
        { status: 423 },
      );
    }

    // Activated path reserved for owner YES + Core outbox — not implemented here.
    return NextResponse.json(
      {
        ok: false,
        error: "staging_send_transport_not_wired",
        deliveryStatus: "blocked_send_not_activated",
        gates: salesPartnerEmailSendGates(),
      },
      { status: 501 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed staging send";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    console.error("[sales-partner/email/staging-send]", message);
    return NextResponse.json(
      { error: "email_staging_send_failed", access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
