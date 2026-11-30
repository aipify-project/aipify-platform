import { NextResponse } from "next/server";
import {
  API_ERROR_CODES,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  evaluateChannelReady,
} from "@/lib/shared-marketing";
import {
  isDatabaseExecutionError,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";

/**
 * Personal seller marketing packages — published only once Core is LIVE.
 * Fail-closed empty list; never invent packages or channel-ready success.
 * Agent 2 seller panel consumes this contract.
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

    // Until Y7 + publish RPCs + seller read RPC: honest empty, not fake success.
    const channelReadyExample = evaluateChannelReady({
      packageStatus: "draft",
      formatValidated: false,
      channelSupportedByAsset: false,
      approvedCopyPresent: false,
      sellerEligible: true,
      sellerSuspended: false,
    });

    return NextResponse.json({
      packages: [],
      programKind,
      persisted: false,
      publishActivated: SHARED_MARKETING_PUBLISH_ACTIVATED,
      notice: "shared_marketing_seller_core_pending",
      channelReadyPolicy: {
        readyMeans: "format_validated_and_published_and_placement_fit",
        notExternalAdApproval: true,
        supportsDirectPublish: false,
        example: channelReadyExample,
      },
      actions: {
        download: "blocked_until_published_asset",
        copyText: "blocked_until_published_copy",
        share: "manual_fallback_only",
        editAdminOriginal: false,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list seller packages";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, packages: [] },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
