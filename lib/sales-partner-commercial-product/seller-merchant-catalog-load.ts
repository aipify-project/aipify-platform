/**
 * Published merchant products for authorized seller companies.
 * Feature owner: CUSTOMER APP. Never invents prices, commissions, logos, or referral tokens.
 * Sales links stay locked until the matching company Academy certification has passed.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import { parsePartnerOverview } from "@/lib/certified-sales-partner/partner-overview";
import { evaluateCompanyAcademySalesEligibility } from "@/lib/certified-sales-partner/academy/company-sales-eligibility";
import { merchantProductAcademyKey } from "@/lib/certified-sales-partner/academy/product-key";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { parseMerchantProductVariants } from "./merchant-product-variants";
import {
  defaultProductCommissionDraft,
  type ProductCommissionRegisterDraft,
} from "./product-commission-register";
import type { SellerAuthorizedCompany } from "./seller-company-nav";
import type { SellerSalesProductInput } from "./seller-sales-products";

export type SellerMerchantCatalogLoadResult = {
  products: SellerSalesProductInput[];
  promoteAllowedByProductKey: Record<string, boolean>;
  certificationStatusByProductKey: Record<string, string | null>;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function minorToMajor(value: number | null): number | null {
  return value == null ? null : value / 100;
}

function commissionFromRow(row: Record<string, unknown>): {
  mode: ProductCommissionRegisterDraft["mode"];
  fixedAmountMajor: number | null;
  percentRate: number | null;
  commissionAuthoritative: boolean;
} {
  const mode = row.mode === "percent" ? "percent" : "fixed";
  if (mode === "percent") {
    const bp = asNumber(row.percent_basis_points);
    return {
      mode,
      fixedAmountMajor: null,
      percentRate: bp == null ? null : bp / 100,
      commissionAuthoritative: bp != null,
    };
  }
  const minor = asNumber(row.fixed_amount_minor);
  return {
    mode,
    fixedAmountMajor: minorToMajor(minor),
    percentRate: null,
    commissionAuthoritative: minor != null,
  };
}

export async function loadSellerMerchantCatalogForPanel(input: {
  supabase: SupabaseClient;
  companies: readonly SellerAuthorizedCompany[];
}): Promise<SellerMerchantCatalogLoadResult> {
  const empty: SellerMerchantCatalogLoadResult = {
    products: [],
    promoteAllowedByProductKey: {},
    certificationStatusByProductKey: {},
  };
  if (input.companies.length === 0) return empty;

  const companyById = new Map(input.companies.map((company) => [company.companyId, company]));
  const companyIds = [...companyById.keys()];

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return empty;
  }

  const selectWithVariants =
    "id, owner_tenant_id, product_name, reference_price_minor, currency, mode, fixed_amount_minor, percent_basis_points, earning_trigger, sales_page_url, short_description, image_url, is_subscription_product, publication_status, variants_json, archived_at";
  const selectWithoutVariants =
    "id, owner_tenant_id, product_name, reference_price_minor, currency, mode, fixed_amount_minor, percent_basis_points, earning_trigger, sales_page_url, short_description, image_url, is_subscription_product, publication_status, archived_at";
  const withVariants = await admin
    .from("sales_partner_merchant_products")
    .select(selectWithVariants)
    .in("owner_tenant_id", companyIds)
    .eq("publication_status", "published")
    .is("archived_at", null);
  const fallback = withVariants.error
    ? await admin
        .from("sales_partner_merchant_products")
        .select(selectWithoutVariants)
        .in("owner_tenant_id", companyIds)
        .eq("publication_status", "published")
        .is("archived_at", null)
    : null;
  const data = (fallback ?? withVariants).data as Array<Record<string, unknown>> | null;
  const error = (fallback ?? withVariants).error;
  if (error || !Array.isArray(data)) return empty;

  const overviewRpc = await callCspRpc(input.supabase, "csp_get_partner_overview");
  const overview = overviewRpc.ready ? parsePartnerOverview(overviewRpc.data) : null;
  const partnerStatus = overview?.partnerStatus ?? null;
  if (
    partnerStatus === "suspended" ||
    partnerStatus === "rejected" ||
    partnerStatus === "terminated"
  ) {
    return empty;
  }
  const partnerApproved =
    partnerStatus === "approved" ||
    partnerStatus === "active" ||
    partnerStatus === "certified";
  const certifications = (overview?.certifications ?? []).map((row) => ({
    productKey: row.productKey ?? "",
    status: row.status ?? "not_started",
  }));

  const products: SellerSalesProductInput[] = [];
  const promoteAllowedByProductKey: Record<string, boolean> = {};
  const certificationStatusByProductKey: Record<string, string | null> = {};

  for (const raw of data) {
    const row = raw as Record<string, unknown>;
    const productId = asString(row.id);
    const companyId = asString(row.owner_tenant_id);
    const productName = asString(row.product_name);
    const academyKey = productId ? merchantProductAcademyKey(productId) : null;
    const company = companyId ? companyById.get(companyId) : undefined;
    if (!productId || !companyId || !productName || !academyKey || !company) continue;

    const eligibility = evaluateCompanyAcademySalesEligibility({
      productKey: academyKey,
      partnerApproved,
      certifications,
    });
    const certified = eligibility.eligible === true;
    const certStatus =
      certifications.find((item) => item.productKey === academyKey)?.status ?? "not_started";
    certificationStatusByProductKey[academyKey] = certStatus;
    promoteAllowedByProductKey[academyKey] = certified;

    const commission = commissionFromRow(row);
    const variants = parseMerchantProductVariants(row.variants_json).variants.filter(
      (variant) => variant.available !== false,
    );
    const subscription = row.is_subscription_product === true;
    const interval = subscription ? "month" : "one_time";
    const basePrice = minorToMajor(asNumber(row.reference_price_minor));
    const currency = asString(row.currency) ?? "";

    const rows =
      variants.length > 0
        ? variants.map((variant, index) => ({
            variantKey: variant.variantKey || `variant_${index + 1}`,
            name: variant.label?.trim() || productName,
            price: variant.referencePriceMajor ?? basePrice,
            currency: variant.currency?.trim() || currency,
            sortOrder: index,
            commissionMode:
              variant.commissionMode === "fixed" || variant.commissionMode === "percent"
                ? variant.commissionMode
                : commission.mode,
            fixedAmountMajor:
              variant.commissionMode === "fixed"
                ? variant.fixedAmountMajor
                : variant.commissionMode === "percent"
                  ? null
                  : commission.fixedAmountMajor,
            percentRate:
              variant.commissionMode === "percent"
                ? variant.percentRate
                : variant.commissionMode === "fixed"
                  ? null
                  : commission.percentRate,
            commissionAuthoritative:
              variant.commissionMode === "fixed"
                ? variant.fixedAmountMajor != null
                : variant.commissionMode === "percent"
                  ? variant.percentRate != null
                  : commission.commissionAuthoritative,
          }))
        : [
            {
              variantKey: "default",
              name: productName,
              price: basePrice,
              currency,
              sortOrder: 0,
              commissionMode: commission.mode,
              fixedAmountMajor: commission.fixedAmountMajor,
              percentRate: commission.percentRate,
              commissionAuthoritative: commission.commissionAuthoritative,
            },
          ];

    for (const variant of rows) {
      const draft: ProductCommissionRegisterDraft = {
        ...defaultProductCommissionDraft(),
        productName: variant.name,
        publicationStatus: "published",
        currency: variant.currency,
        referencePriceMajor: variant.price,
        mode: variant.commissionMode,
        fixedAmountMajor: variant.fixedAmountMajor,
        percentRate: variant.percentRate,
        earningTrigger:
          row.earning_trigger === "second_distinct_paid_period" ||
          row.earning_trigger === "every_qualifying_payment"
            ? row.earning_trigger
            : "first_confirmed_payment",
        imageUrl: asString(row.image_url),
        shortDescription: asString(row.short_description),
        salesPageUrl: asString(row.sales_page_url),
        isSubscriptionProduct: subscription,
      };
      products.push({
        id: `${academyKey}::${variant.variantKey}::${interval}`,
        draft,
        companyId,
        sortOrder: variant.sortOrder,
        commissionAuthoritative: variant.commissionAuthoritative,
        earningTriggerAuthoritative: variant.commissionAuthoritative,
        availabilityStatus: certified ? "active_for_seller_sales" : "certification_required",
        referralToken: company.referralToken,
        referralChannel: company.referralChannel ?? "merchant_referral",
        certificationStatus: certStatus,
      });
    }
  }

  return { products, promoteAllowedByProductKey, certificationStatusByProductKey };
}
