/**
 * Platform Admin — public seller application detail.
 * Read-only. Decision writes stay on POST .../decide.
 */
import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  fetchPublicSellerApplicationDetail,
  isPublicSellerProfileId,
} from "@/lib/platform/public-seller-application-detail";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const { id } = await context.params;
    if (!isPublicSellerProfileId(id)) {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
    }

    const result = await fetchPublicSellerApplicationDetail(id);
    if (result.kind === "not_found") {
      return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
    }
    if (result.kind === "error") {
      return NextResponse.json(
        { ok: false, error: "public_seller_application_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }
    return NextResponse.json({ ok: true, application: result.detail }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { ok: false, error: "public_seller_application_unavailable" },
      { status: 500, headers: NO_STORE },
    );
  }
}
