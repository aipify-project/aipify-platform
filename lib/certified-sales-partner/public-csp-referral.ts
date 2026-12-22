/**
 * SERVER-ONLY public CSP referral resolve.
 * A code-format match is never enough to list products or credit a seller.
 * Fail closed when the link, partner, or product certification is missing.
 * Channel and stored product come from the link row, not from URL parameters.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isCspLinkCode } from "./attribution-policy";
import { publicCspChannelFromStoredLink, normalizePublicCspProductKey } from "./public-link-identity";
import { isCspPublicSellingStatus } from "./public-csp-referral-status";

export { isCspPublicSellingStatus } from "./public-csp-referral-status";

export type PublicCspReferralResolve =
  | {
      ok: true;
      productKeys: string[];
      channel: string;
      storedProductKey: string | null;
    }
  | { ok: false; reason: "invalid_code" | "unavailable" };

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

type LinkRow = {
  id?: unknown;
  partner_id?: unknown;
  active?: unknown;
  channel_origin?: unknown;
  product_id?: unknown;
};

async function readActiveLink(
  admin: ReturnType<typeof createServiceRoleClient>,
  code: string,
): Promise<LinkRow | null> {
  const withProduct = await admin
    .from("csp_attribution_links")
    .select("id, partner_id, active, channel_origin, product_id")
    .eq("code", code)
    .maybeSingle();
  if (!withProduct.error && withProduct.data) return withProduct.data as LinkRow;

  const withoutProduct = await admin
    .from("csp_attribution_links")
    .select("id, partner_id, active, channel_origin")
    .eq("code", code)
    .maybeSingle();
  if (withoutProduct.error || !withoutProduct.data) return null;
  return withoutProduct.data as LinkRow;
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

  const link = await readActiveLink(admin, code);
  if (!link?.partner_id || link.active !== true) {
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
    .map((row) => normalizePublicCspProductKey(asText((row as { product_key?: unknown }).product_key)))
    .filter(Boolean);

  if (productKeys.length === 0) return { ok: false, reason: "unavailable" };

  let storedProductKey: string | null = null;
  const storedProductId = asText(link.product_id);
  if (storedProductId) {
    const stored = products.find((row) => asText((row as { id?: unknown }).id) === storedProductId);
    const key = stored
      ? normalizePublicCspProductKey(asText((stored as { product_key?: unknown }).product_key))
      : "";
    storedProductKey = key || null;
    if (!storedProductKey) {
      const { data: storedProduct, error: storedError } = await admin
        .from("csp_sales_products")
        .select("id, product_key, published")
        .eq("id", storedProductId)
        .maybeSingle();
      if (storedError || !storedProduct || (storedProduct as { published?: unknown }).published !== true) {
        return { ok: false, reason: "unavailable" };
      }
      storedProductKey =
        normalizePublicCspProductKey(asText((storedProduct as { product_key?: unknown }).product_key)) || null;
    }
  }

  return {
    ok: true,
    productKeys,
    channel: publicCspChannelFromStoredLink(asText(link.channel_origin)),
    storedProductKey,
  };
}
