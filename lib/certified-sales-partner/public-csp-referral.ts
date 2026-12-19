/**
 * SERVER-ONLY public CSP referral resolve.
 * A code-format match is never enough to list products or credit a seller.
 * Fail closed when the link, partner, or product certification is missing.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isCspLinkCode } from "./attribution-policy";
import { isCspPublicSellingStatus } from "./public-csp-referral-status";

export { isCspPublicSellingStatus } from "./public-csp-referral-status";

export type PublicCspReferralResolve =
  | { ok: true; productKeys: string[] }
  | { ok: false; reason: "invalid_code" | "unavailable" };

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function resolvePublicCspReferral(
  rawCode: string | null | undefined,
): Promise<PublicCspReferralResolve> {
  const code = String(rawCode ?? "").trim().toLowerCase();
  if (!isCspLinkCode(code)) return { ok: false, reason: "invalid_code" };

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  const { data: link, error: linkError } = await admin
    .from("csp_attribution_links")
    .select("id, partner_id, active")
    .eq("code", code)
    .maybeSingle();
  if (linkError || !link?.partner_id || link.active !== true) {
    return { ok: false, reason: "unavailable" };
  }

  const { data: partner, error: partnerError } = await admin
    .from("csp_partner_profiles")
    .select("id, status")
    .eq("id", link.partner_id)
    .maybeSingle();
  if (partnerError || !partner?.id || !isCspPublicSellingStatus(asText(partner.status))) {
    return { ok: false, reason: "unavailable" };
  }

  const { data: certifications, error: certError } = await admin
    .from("csp_product_certifications")
    .select("product_id, status")
    .eq("partner_id", partner.id)
    .eq("status", "passed");
  if (certError || !Array.isArray(certifications) || certifications.length === 0) {
    return { ok: false, reason: "unavailable" };
  }

  const productIds = certifications
    .map((row) => asText((row as { product_id?: unknown }).product_id))
    .filter(Boolean);
  if (productIds.length === 0) return { ok: false, reason: "unavailable" };

  const { data: products, error: productError } = await admin
    .from("csp_sales_products")
    .select("id, product_key, published")
    .in("id", productIds);
  if (productError || !Array.isArray(products)) {
    return { ok: false, reason: "unavailable" };
  }

  const productKeys = products
    .filter((row) => (row as { published?: unknown }).published === true)
    .map((row) => asText((row as { product_key?: unknown }).product_key).toLowerCase().replace(/-/g, "_"))
    .filter(Boolean);

  if (productKeys.length === 0) return { ok: false, reason: "unavailable" };
  return { ok: true, productKeys };
}
