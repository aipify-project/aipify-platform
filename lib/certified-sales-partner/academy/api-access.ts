/**
 * Seller Academy API gate.
 * Suspended / rejected / terminated / pending partners must not start exams,
 * submit certification, download certificates, or list seller courses.
 */
import { NextResponse } from "next/server";
import {
  fetchCspPartnerStatusForAuthUser,
  isCspPartnerPortalStatusAllowed,
} from "@/lib/certified-sales-partner/partner-access";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";

export async function requireCspAcademyApiAccess(): Promise<
  | { ok: true; access: Extract<Awaited<ReturnType<typeof requirePartnersPortalApiAccess>>, { ok: true }>["access"] }
  | { ok: false; response: NextResponse }
> {
  const gate = await requirePartnersPortalApiAccess();
  if (!gate.ok) return gate;

  const status = await fetchCspPartnerStatusForAuthUser(gate.access.userId);
  if (!isCspPartnerPortalStatusAllowed(status)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return gate;
}
