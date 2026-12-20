import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerApplicationNeedsReview } from "@/lib/platform/public-seller-application-review";
import { SELLER_PANEL_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";
import { resolvePublicSellerApplicationReference } from "@/lib/growth-partner-signup/application-reference";

export const dynamic = "force-dynamic";

/** Signed-in applicants resume the existing application instead of restarting the form. */
export async function GET() {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }

  const profileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
  if (!profileRead.ok) {
    return NextResponse.json(
      { ok: false, authenticated: true, error: "status_unavailable" },
      { status: 503 },
    );
  }
  const profile = profileRead.profile;
  if (!profile) {
    return NextResponse.json({
      ok: true,
      authenticated: true,
      exists: false,
      continuePath: null,
    });
  }

  return NextResponse.json({
    ok: true,
    authenticated: true,
    exists: true,
    partnerStatus: profile.partnerStatus,
    certificationStatus: profile.certificationStatus,
    needsReview: publicSellerApplicationNeedsReview(profile.partnerStatus),
    continuePath: SELLER_PANEL_ROUTE,
    applicationReference: resolvePublicSellerApplicationReference({
      profileId: profile.profileId,
    }),
  });
}
