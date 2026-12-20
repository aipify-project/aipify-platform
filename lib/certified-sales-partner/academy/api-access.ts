/**
 * Seller Academy API gate.
 * Suspended / rejected / terminated partners must not start exams,
 * submit certification, download certificates, or list seller courses.
 * Approved Aipify sellers may train in seller Academy. Merchant-company
 * sellers keep company Academy and must not open Aipify seller courses
 * through this gate. Pending applicants stay on application status until
 * approval. Previously earned certificates remain readable.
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
import { listCallerAcademyCertificates } from "./caller-certificate";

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

  if (
    portal.ok &&
    isCspPartnerPortalStatusAllowed(status) &&
    learner.allowed &&
    !learner.membershipOnly
  ) {
    return { ok: true, access: { userId, supabase, learner } };
  }

  if (!learner.allowed || learner.membershipOnly) {
    if (!portal.ok && portal.response.status === 503) return portal;
    return forbidden();
  }

  return { ok: true, access: { userId, supabase, learner } };
}

export async function requireCspAcademyCertificateAccess(): Promise<
  | { ok: true; access: AcademyApiAccess }
  | { ok: false; response: NextResponse }
> {
  const training = await requireCspAcademyApiAccess();
  if (training.ok) return training;
  if (training.response.status !== 403) return training;

  const supabase = await createClient();
  const userId = (await getAuthenticatedUserFromSession(supabase))?.id ?? "";
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const learner = await resolveAcademyLearnerAccess({ supabase, authUserId: userId });
  const listed = await listCallerAcademyCertificates({
    supabase,
    authUserId: userId,
  });
  if (listed.certificates.length > 0) {
    return { ok: true, access: { userId, supabase, learner } };
  }
  return training;
}
