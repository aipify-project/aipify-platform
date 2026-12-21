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
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
} from "@/lib/sales-partner-commercial-product/recruitment-landing";

/**
 * Publish / unpublish recruitment landing — fail-closed until flags + Core YES.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      confirmation?: boolean;
      idempotencyKey?: string;
    } | null;

    const action = body?.action === "unpublish" ? "unpublish" : "publish";

    if (!RECRUITMENT_LANDING_WRITES_ACTIVATED || !RECRUITMENT_LANDING_PUBLISH_ACTIVATED) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        action,
        notice:
          action === "publish"
            ? "recruitment_publish_not_activated"
            : "recruitment_unpublish_not_activated",
        writesActivated: RECRUITMENT_LANDING_WRITES_ACTIVATED,
        publishActivated: RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
      });
    }

    if (body?.confirmation !== true) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        error: "confirmation_required",
      });
    }

    const rpc =
      action === "publish"
        ? "publish_sales_partner_recruitment_landing"
        : "unpublish_sales_partner_recruitment_landing";

    const { data, error } = await supabase.rpc(rpc, {
      p_program_key: "tenant_commercial",
      p_confirmation: true,
      p_idempotency_key: body.idempotencyKey ?? crypto.randomUUID(),
    });

    if (error) {
      console.error(`[sales-partner/recruitment/publish ${action}]`, error.message);
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "recruitment_core_writer_pending",
        error: "recruitment_publish_failed",
      });
    }

    const payload = data as { ok?: boolean; persisted?: boolean; reason?: string } | null;
    return NextResponse.json({
      ok: Boolean(payload?.ok),
      persisted: Boolean(payload?.persisted),
      action,
      reason: payload?.reason,
      result: data,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish recruitment";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "recruitment_publish_failed", access_state, ok: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
