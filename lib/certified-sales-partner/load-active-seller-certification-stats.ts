import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  overlayActiveSellerCertificationStats,
  type ActiveSellerCertificationStats,
} from "./active-seller-certification-stats";

const SELLING = ["certified", "active"] as const;

export async function loadActiveSellerCertificationStats(): Promise<ActiveSellerCertificationStats | null> {
  try {
    const admin = createServiceRoleClient();
    const { data: partners, error: partnerError } = await admin
      .from("csp_partner_profiles")
      .select("id")
      .in("status", [...SELLING]);
    if (partnerError) return null;
    const partnerIds = (partners ?? [])
      .map((row) => (typeof row.id === "string" ? row.id : ""))
      .filter(Boolean);
    if (partnerIds.length === 0) {
      return { certifiedPartners: 0, certificationsActive: 0 };
    }
    const { data: certs, error: certError } = await admin
      .from("csp_product_certifications")
      .select("partner_id")
      .eq("status", "passed")
      .in("partner_id", partnerIds);
    if (certError) return null;
    const certified = new Set(
      (certs ?? [])
        .map((row) => (typeof row.partner_id === "string" ? row.partner_id : ""))
        .filter(Boolean),
    );
    return {
      certifiedPartners: certified.size,
      certificationsActive: Array.isArray(certs) ? certs.length : 0,
    };
  } catch {
    return null;
  }
}

export async function overlayCspOverviewActiveSellerStats(
  overview: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return overlayActiveSellerCertificationStats(overview, await loadActiveSellerCertificationStats());
}
