/**
 * Seller Academy API gate.
 * Suspended / rejected / terminated partners must not start exams,
 * submit certification, download certificates, or list seller courses.
 * Authorized merchant-company sellers may train without an Aipify CSP portal row.
 */
import { NextResponse } from "next/server";
import {
  fetchCspPartnerStatusForAuthUser,
  isCspPartnerPortalStatusAllowed,
} from "@/lib/certified-sales-partner/partner-access";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import type { SupabaseClient } from "@supabase/supabase-js";

type AcademyApiAccess = {
  userId: string;
  supabase: SupabaseClient;
};

function forbidden(): { ok: false; response: NextResponse } {
  return {
    ok: false,
    response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
  };
}

function isCspAcademyBlocked(status: string | null): boolean {
  return status === "suspended" || status === "rejected" || status === "terminated";
}

export async function requireCspAcademyApiAccess(): Promise<
  | { ok: true; access: AcademyApiAccess }
  | { ok: false; response: NextResponse }
> {
  const portal = await requirePartnersPortalApiAccess();
  if (portal.ok) {
    const status = await fetchCspPartnerStatusForAuthUser(portal.access.userId);
    if (!isCspPartnerPortalStatusAllowed(status)) {
      return forbidden();
    }
    return {
      ok: true,
      access: { userId: portal.access.userId, supabase: portal.access.supabase },
    };
  }

  if (portal.response.status === 401) return portal;

  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const status = await fetchCspPartnerStatusForAuthUser(user.id);
  if (isCspAcademyBlocked(status)) return forbidden();

  const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase });
  if (companies.length === 0) return portal.response.status === 503 ? portal : forbidden();

  return { ok: true, access: { userId: user.id, supabase } };
}
