import { NextResponse } from "next/server";
import { assertTenantSellerBroadcastScope } from "@/lib/global-announcements/tenant-seller-broadcast";
import { createClient } from "@/lib/supabase/server";
import { requireReadyAppPortalContext } from "@/lib/tenant/app-portal-route-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Tenant-admin messages to own authorized sellers.
 * Plane is tenant_commercial only. No CSP/Aipify program. No Core send RPC yet —
 * fail-closed (not a fake send). Agent 4 owns panel UI.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const body = (await request.json().catch(() => null)) as {
      program_id?: string;
      seller_ids?: unknown;
      authorized_seller_ids?: unknown;
      audience?: string;
      ledger_plane?: string;
      mass_send?: boolean;
      email?: boolean;
    } | null;

    const organizationId = access.context.organization_id;
    const sellerIds = Array.isArray(body?.seller_ids)
      ? body.seller_ids.filter((id): id is string => typeof id === "string")
      : [];
    const authorizedSellerIds = Array.isArray(body?.authorized_seller_ids)
      ? body.authorized_seller_ids.filter((id): id is string => typeof id === "string")
      : [];

    const scoped = assertTenantSellerBroadcastScope({
      operatorTenantId: organizationId,
      targetTenantId: organizationId,
      programId: body?.program_id,
      audience: body?.audience ?? "own_authorized_sellers",
      ledgerPlane: body?.ledger_plane ?? "tenant_commercial",
      sellerIds,
      authorizedSellerIds,
      massSend: body?.mass_send === true,
      email: body?.email === true,
    });
    if (!scoped.ok) {
      return NextResponse.json(
        { ok: false, error: scoped.error, sent: false },
        { status: 403, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: "tenant_seller_messages_core_not_applied",
        sent: false,
        email: false,
        massSend: false,
      },
      { status: 503, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "messages_send_failed" }, { status: 500, headers: NO_STORE });
  }
}
