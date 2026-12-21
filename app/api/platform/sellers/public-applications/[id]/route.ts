/**
 * Platform Admin — public seller application detail.
 * Decision writes stay on POST .../decide. Opening an already approved
 * application catch-up promotes the canonical CSP partner when it exists.
 */
import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  fetchPublicSellerApplicationDetail,
  isPublicSellerProfileId,
} from "@/lib/platform/public-seller-application-detail";
import { createClient } from "@/lib/supabase/server";
import {
  promoteCanonicalCspAfterPublicApproval,
  reassertPublicSellerApprovalAfterCspPromote,
} from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerProgramApproved } from "@/lib/platform/public-seller-application-review";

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

    const before = await fetchPublicSellerApplicationDetail(id);
    const approvedBefore =
      before.kind === "found" && publicSellerProgramApproved(before.detail.partnerStatus);
    await promoteCanonicalCspAfterPublicApproval({ supabase, profileId: id });
    if (approvedBefore) {
      await reassertPublicSellerApprovalAfterCspPromote({ supabase, profileId: id });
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
