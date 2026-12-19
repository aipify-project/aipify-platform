/**
 * Seller Academy API gate.
 * Suspended / rejected / terminated partners must not start exams,
 * submit certification, download certificates, or list seller courses.
 * Authorized merchant-company sellers and pending applicants may train
 * without opening sales rights or the seller portal.
 */
import { NextResponse } from "next/server";
import {
  fetchCspPartnerStatusForAuthUser,
  isCspPartnerPortalStatusAllowed,
} from "@/lib/certified-sales-partner/partner-access";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAcademyLearnerAccess } from "./learner-access";

type AcademyApiAccess = {
  userId: string;
  supabase: SupabaseClient;
  learner: Awaited<ReturnType<typeof resolveAcademyLearnerAccess>>;
};

function forbidden(): { ok: false; response: NextResponse } {
  return {
    ok: false,
    response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
  };
}

export async function requireCspAcademyApiAccess(): Promise<
  | { ok: true; access: AcademyApiAccess }
  | { ok: false; response: NextResponse }
> {
  const portal = await requirePartnersPortalApiAccess();
  if (!portal.ok && portal.response.status === 401) return portal;

  const supabase = portal.ok ? portal.access.supabase : await createClient();
  const userId = portal.ok
    ? portal.access.userId
    : (await getAuthenticatedUserFromSession(supabase))?.id ?? "";
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const status = await fetchCspPartnerStatusForAuthUser(userId);
  const learner = await resolveAcademyLearnerAccess({ supabase, authUserId: userId });

  if (portal.ok && isCspPartnerPortalStatusAllowed(status) && learner.allowed) {
    return { ok: true, access: { userId, supabase, learner } };
  }

  if (!learner.allowed) {
    if (!portal.ok && portal.response.status === 503) return portal;
    return forbidden();
  }

  return { ok: true, access: { userId, supabase, learner } };
}
