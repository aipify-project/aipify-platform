import { NextResponse } from "next/server";
import {
  API_ERROR_CODES,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
  SHARED_MARKETING_WRITES_ACTIVATED,
  deliverSharedMarketingPublicationNotices,
} from "@/lib/shared-marketing";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";

/**
 * Shared marketing packages — fail-closed until schema + APP flags authorized.
 * Agent 2 consumes this contract; Agent 4 does not ship fake package lists.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: API_ERROR_CODES.unauthorized }, { status: 401 });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const url = new URL(request.url);
    const programKind = url.searchParams.get("programKind") ?? "tenant_commercial";
    if (
      programKind !== "tenant_commercial" &&
      programKind !== "growth_partners_csp" &&
      programKind !== "aipify_owned"
    ) {
      return NextResponse.json(
        { error: API_ERROR_CODES.forbidden_cross_program, packages: [] },
        { status: 400 },
      );
    }

    return NextResponse.json({
      packages: [],
      programKind,
      persisted: false,
      writesActivated: SHARED_MARKETING_WRITES_ACTIVATED,
      publishActivated: SHARED_MARKETING_PUBLISH_ACTIVATED,
      storageActivated: SHARED_MARKETING_STORAGE_ACTIVATED,
      notice: "shared_marketing_core_pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list packages";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, packages: [] },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

/**
 * Publish / package write stays fail-closed until Agent 4 writers + flags are live.
 * After a future committed publish, call deliverSharedMarketingPublicationNotices
 * with server-resolved recipients — never draft, never cross-program, no email.
 */
export async function POST() {
  const deliveryProbe = await deliverSharedMarketingPublicationNotices({
    event: null,
    publicationStatus: "published",
    committed: false,
    recipients: [],
    resolveTenantIdForSeller: () => null,
  });

  return NextResponse.json(
    {
      saved: false,
      persisted: false,
      error: API_ERROR_CODES.writer_not_activated,
      writesActivated: SHARED_MARKETING_WRITES_ACTIVATED,
      publishActivated: SHARED_MARKETING_PUBLISH_ACTIVATED,
      storageActivated: SHARED_MARKETING_STORAGE_ACTIVATED,
      publicationNotices: {
        ok: deliveryProbe.ok,
        reason: deliveryProbe.ok ? null : deliveryProbe.reason,
        wired: true,
      },
    },
    { status: 403 },
  );
}
