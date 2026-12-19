/**
 * SERVER-ONLY public merchant referral resolve.
 * Redirects only to the published product HTTPS sales page from Core.
 * Sales stay fail-closed until the selling partner has passed the matching company course.
 * Never invents destinations or exposes commission.
 */
import "server-only";
import { merchantProductAcademyKey } from "@/lib/certified-sales-partner/academy/product-key";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const MERCHANT_REFERRAL_TOKEN_RE = /^[a-f0-9]{32}$/;

export function isMerchantReferralToken(value: string | null | undefined): boolean {
  return typeof value === "string" && MERCHANT_REFERRAL_TOKEN_RE.test(value.trim().toLowerCase());
}

function httpsDestination(raw: string | null | undefined): string | null {
  const value = raw?.trim() ?? "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

type MerchantLinkRow = {
  owner_tenant_id: string;
  seller_membership_id: string | null;
  destination_url: string | null;
};

async function loadActiveMerchantLink(token: string): Promise<MerchantLinkRow | null> {
  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data, error } = await admin
    .from("sales_partner_merchant_sales_links")
    .select("owner_tenant_id, seller_membership_id, status, destination_url")
    .eq("token", token)
    .eq("status", "active")
    .maybeSingle();
  if (error || !data?.owner_tenant_id) return null;
  return {
    owner_tenant_id: String(data.owner_tenant_id),
    seller_membership_id:
      typeof data.seller_membership_id === "string" ? data.seller_membership_id : null,
    destination_url: typeof data.destination_url === "string" ? data.destination_url : null,
  };
}

async function sellerPassedCompanyProduct(input: {
  sellerMembershipId: string | null;
  academyKey: string;
}): Promise<boolean> {
  if (!input.sellerMembershipId) return false;
  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return false;
  }
  const { data: membership } = await admin
    .from("sales_partner_program_memberships")
    .select("seller_user_id, status, role")
    .eq("id", input.sellerMembershipId)
    .maybeSingle();
  if (
    !membership ||
    membership.status !== "active" ||
    membership.role !== "seller" ||
    typeof membership.seller_user_id !== "string"
  ) {
    return false;
  }
  const { data: partner } = await admin
    .from("csp_partner_profiles")
    .select("id, status")
    .eq("auth_user_id", membership.seller_user_id)
    .maybeSingle();
  if (
    !partner?.id ||
    (partner.status !== "approved" &&
      partner.status !== "active" &&
      partner.status !== "certified")
  ) {
    return false;
  }
  const { data: product } = await admin
    .from("csp_sales_products")
    .select("id")
    .eq("product_key", input.academyKey)
    .maybeSingle();
  if (!product?.id) return false;
  const { data: cert } = await admin
    .from("csp_product_certifications")
    .select("status")
    .eq("partner_id", partner.id)
    .eq("product_id", product.id)
    .maybeSingle();
  const status = typeof cert?.status === "string" ? cert.status.trim().toLowerCase() : "";
  return status === "passed" || status === "active" || status === "certified";
}

export async function resolvePublicMerchantReferralDestination(input: {
  token: string;
  productKey?: string | null;
}): Promise<string | null> {
  const token = input.token.trim().toLowerCase();
  if (!isMerchantReferralToken(token)) return null;
  const link = await loadActiveMerchantLink(token);
  if (!link) return null;

  const productRef = input.productKey?.trim().toLowerCase() ?? "";
  if (!productRef) {
    return httpsDestination(link.destination_url);
  }

  const academyKey = productRef.replace(/-/g, "");
  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return null;
  }
  const { data: products, error: productError } = await admin
    .from("sales_partner_merchant_products")
    .select("id, sales_page_url, publication_status, archived_at")
    .eq("owner_tenant_id", link.owner_tenant_id)
    .eq("publication_status", "published")
    .is("archived_at", null);
  if (productError || !Array.isArray(products)) return null;

  const match = products.find((row) => {
    const id = typeof row.id === "string" ? row.id : "";
    return (
      id.toLowerCase() === productRef ||
      merchantProductAcademyKey(id) === academyKey ||
      merchantProductAcademyKey(id) === productRef
    );
  });
  const matchKey = typeof match?.id === "string" ? merchantProductAcademyKey(match.id) : null;
  if (!matchKey) return null;
  if (
    !(await sellerPassedCompanyProduct({
      sellerMembershipId: link.seller_membership_id,
      academyKey: matchKey,
    }))
  ) {
    return null;
  }
  return httpsDestination(typeof match?.sales_page_url === "string" ? match.sales_page_url : null);
}

export async function listPublicMerchantReferralProducts(tokenRaw: string): Promise<
  Array<{ productKey: string; title: string; href: string; imagePath: string | null }>
> {
  const token = tokenRaw.trim().toLowerCase();
  if (!isMerchantReferralToken(token)) return [];
  const link = await loadActiveMerchantLink(token);
  if (!link) return [];

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return [];
  }
  const { data: products, error } = await admin
    .from("sales_partner_merchant_products")
    .select("id, product_name, image_url, publication_status, archived_at")
    .eq("owner_tenant_id", link.owner_tenant_id)
    .eq("publication_status", "published")
    .is("archived_at", null);
  if (error || !Array.isArray(products)) return [];

  const cards: Array<{ productKey: string; title: string; href: string; imagePath: string | null }> =
    [];
  for (const row of products) {
    const id = typeof row.id === "string" ? row.id : "";
    const title = typeof row.product_name === "string" ? row.product_name.trim() : "";
    const productKey = merchantProductAcademyKey(id);
    if (!productKey || !title) continue;
    if (
      !(await sellerPassedCompanyProduct({
        sellerMembershipId: link.seller_membership_id,
        academyKey: productKey,
      }))
    ) {
      continue;
    }
    cards.push({
      productKey,
      title,
      href: `/r/${encodeURIComponent(token)}/p/${encodeURIComponent(productKey)}`,
      imagePath: typeof row.image_url === "string" && row.image_url.trim() ? row.image_url.trim() : null,
    });
  }
  return cards;
}
