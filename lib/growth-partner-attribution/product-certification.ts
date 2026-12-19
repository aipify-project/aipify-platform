import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";
import { publicSellerSalesRightsGranted } from "@/lib/platform/public-seller-application-review";
import { normalizeGrowthPartnerProductKey } from "./product-certification-key";

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export { normalizeGrowthPartnerProductKey };

/** Product links stay closed unless program approval, live certification, and a passed product certificate are all present. */
export async function growthPartnerProductCertificationAllowsSale(
  profileId: string | null | undefined,
  productSlug: string | null | undefined,
): Promise<boolean> {
  const id = asText(profileId);
  const productKey = normalizeGrowthPartnerProductKey(productSlug);
  if (!id || !productKey) return false;

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return false;
  }

  const { data: profile, error: profileError } = await admin
    .from("growth_partner_app_profiles")
    .select("auth_user_id, partner_status, certification_status")
    .eq("id", id)
    .maybeSingle();
  if (profileError || !profile?.auth_user_id) return false;
  if (!publicSellerSalesRightsGranted(asText(profile.partner_status), asText(profile.certification_status))) {
    return false;
  }

  const { data: partner, error: partnerError } = await admin
    .from("csp_partner_profiles")
    .select("id, status")
    .eq("auth_user_id", profile.auth_user_id)
    .maybeSingle();
  if (partnerError || !partner?.id || !isCspPublicSellingStatus(asText(partner.status))) {
    return false;
  }

  const { data: product, error: productError } = await admin
    .from("csp_sales_products")
    .select("id, product_key, published")
    .eq("product_key", productKey)
    .maybeSingle();
  if (productError || !product?.id || product.published !== true) return false;

  const { data: certification, error: certError } = await admin
    .from("csp_product_certifications")
    .select("status")
    .eq("partner_id", partner.id)
    .eq("product_id", product.id)
    .maybeSingle();
  if (certError) return false;
  return asText(certification?.status).toLowerCase() === "passed";
}
