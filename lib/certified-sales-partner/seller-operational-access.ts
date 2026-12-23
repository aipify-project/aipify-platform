import { NextResponse } from "next/server";
import {
  fetchCspPartnerStatusForAuthUser,
  isCspOperationalSellerStatus,
} from "@/lib/certified-sales-partner/partner-access";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import type { SupabaseClient } from "@supabase/supabase-js";

type OperationalAccess = {
  userId: string;
  supabase: SupabaseClient;
};

function forbidden(): { ok: false; response: NextResponse } {
  return {
    ok: false,
    response: NextResponse.json({ error: "forbidden" }, { status: 403 }),
  };
}

export async function denyPendingCspOperationalAccess(
  userId: string,
): Promise<NextResponse | null> {
  const status = await fetchCspPartnerStatusForAuthUser(userId);
  if (status && !isCspOperationalSellerStatus(status)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return null;
}

export async function requireApprovedCspOperationalApiAccess(): Promise<
  | { ok: true; access: OperationalAccess }
  | { ok: false; response: NextResponse }
> {
  const portal = await requirePartnersPortalApiAccess();
  if (!portal.ok) return portal;

  const denied = await denyPendingCspOperationalAccess(portal.access.userId);
  if (denied) {
    return { ok: false, response: denied };
  }
  return {
    ok: true,
    access: { userId: portal.access.userId, supabase: portal.access.supabase },
  };
}

export async function requireApprovedCspOperationalSessionAccess(): Promise<
  | { ok: true; access: OperationalAccess }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  const denied = await denyPendingCspOperationalAccess(user.id);
  if (denied) {
    return { ok: false, response: denied };
  }
  return { ok: true, access: { userId: user.id, supabase } };
}
