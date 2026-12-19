import { NextResponse } from "next/server";
import { bindRegistrationAttribution } from "@/lib/registration/bind-registration-attribution";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Attach existing GP/CSP referral cookies after a verified identity has a real organization.
 * Registration source is not commission. Missing cookies or organization is a no-op.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const orgResult = await supabase.rpc("get_app_organization_context");
  const context = parseAppOrganizationContext(orgResult.data);
  const organizationId = context.organization_id?.trim() || "";
  if (!organizationId) {
    return NextResponse.json({ ok: true, bound: false, reason: "organization_missing" }, { headers: NO_STORE });
  }

  await bindRegistrationAttribution({
    payload: { organization_id: organizationId },
    cookieHeader: request.headers.get("cookie"),
    customerAuthUserId: user.id,
  });

  return NextResponse.json({ ok: true, bound: true }, { headers: NO_STORE });
}
