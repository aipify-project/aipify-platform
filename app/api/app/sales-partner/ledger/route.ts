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
  resolveMerchantLedgerStatus,
  type MerchantLedgerSurface,
} from "@/lib/sales-partner-commercial-product/merchant-ledger-status";

const SURFACES: MerchantLedgerSurface[] = ["sales", "commissions", "settlements"];

/**
 * Merchant ledger status — fail-closed until Core conversion tables + RPCs are YES-applied.
 * Never returns fabricated sales or commission rows.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const url = new URL(request.url);
    const raw = url.searchParams.get("surface");
    const surface = SURFACES.includes(raw as MerchantLedgerSurface)
      ? (raw as MerchantLedgerSurface)
      : "sales";

    const status = resolveMerchantLedgerStatus(surface);
    return NextResponse.json({
      ok: true,
      status,
      rows: [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load ledger";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
