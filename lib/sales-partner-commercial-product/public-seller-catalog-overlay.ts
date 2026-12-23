/**
 * Public seller catalog overlay. Growth slug links stay closed until approval,
 * certification, a selling CSP partner, and the product certificate are all present.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { growthPartnerProductCertificationAllowsSale } from "@/lib/growth-partner-attribution/product-certification";
import {
  isGrowthPartnerPublicSlug,
  publicSellerProgramApproved,
} from "@/lib/platform/public-seller-application-review";
import {
  tryLoadPublicSellerCanonicalProfile,
  loadPublicSellerCertificationStatusByProductKey,
  loadPublicSellerProductSaleState,
  preparePublicSellerSalesJourney,
  publicSellerRegistryEligible,
  type PublicSellerCanonicalProfile,
} from "@/lib/platform/public-seller-canonical-csp";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolveSellerAipifyLifecycle } from "./seller-aipify-lifecycle";
import type { SellerAipifyCatalogLoadResult } from "./seller-aipify-catalog-load-result";

export async function overlayPublicSellerCatalog(input: {
  supabase: SupabaseClient;
  catalog: SellerAipifyCatalogLoadResult;
}): Promise<SellerAipifyCatalogLoadResult> {
  // A failed Core catalog read must stay unavailable. Do not rewrite it from a
  // public-seller profile or treat a profile id as Core readiness.
  if (input.catalog.aipifyLifecycle === "temporarily_unavailable") {
    return input.catalog;
  }

  const user = await getAuthenticatedUserFromSession(input.supabase);
  if (!user) return input.catalog;

  let prepared: PublicSellerCanonicalProfile | null = null;
  try {
    prepared = await preparePublicSellerSalesJourney({
      supabase: input.supabase,
      authUserId: user.id,
    });
  } catch {
    prepared = null;
  }
  const profile = prepared ?? (await tryLoadPublicSellerCanonicalProfile(user.id)).profile;
  if (!profile) return input.catalog;

  return applyPublicSellerCatalogProfile({
    catalog: input.catalog,
    profile,
    authUserId: user.id,
  });
}

async function applyPublicSellerCatalogProfile(input: {
  catalog: SellerAipifyCatalogLoadResult;
  profile: PublicSellerCanonicalProfile;
  authUserId: string;
}): Promise<SellerAipifyCatalogLoadResult> {
  let sale: Awaited<ReturnType<typeof loadPublicSellerProductSaleState>>;
  try {
    sale = await loadPublicSellerProductSaleState(input.authUserId);
  } catch {
    return {
      ...input.catalog,
      promoteAllowedByProductKey: Object.fromEntries(
        Object.keys(input.catalog.promoteAllowedByProductKey).map((key) => [key, false]),
      ),
    };
  }
  const slug = isGrowthPartnerPublicSlug(input.profile.primaryLinkSlug)
    ? input.profile.primaryLinkSlug
    : null;
  const registryOk = publicSellerRegistryEligible(input.profile);
  const approved = registryOk && publicSellerProgramApproved(input.profile.partnerStatus);

  const promoteAllowedByProductKey = { ...input.catalog.promoteAllowedByProductKey };
  const certificationStatusByProductKey = {
    ...input.catalog.certificationStatusByProductKey,
    ...(await loadPublicSellerCertificationStatusByProductKey(input.authUserId)),
  };
  const productKeys = new Set<string>([
    ...Object.keys(promoteAllowedByProductKey),
    ...Object.keys(certificationStatusByProductKey),
    ...input.catalog.products.map((row) => row.id.split("::")[0] ?? row.id),
  ]);
  for (const productKey of productKeys) {
    if (!productKey) continue;
    promoteAllowedByProductKey[productKey] = approved
      ? await growthPartnerProductCertificationAllowsSale(input.profile.profileId, productKey)
      : false;
  }

  const hasEligibleProductLink = Object.values(promoteAllowedByProductKey).some(Boolean);
  const aipifyLifecycle = resolveSellerAipifyLifecycle({
    partnerStatus: input.profile.partnerStatus,
    hasEligibleProductLink: hasEligibleProductLink && Boolean(slug),
  });

  return {
    ...input.catalog,
    coreReady: input.catalog.coreReady,
    sellerActive: approved,
    partnerStatus: input.profile.partnerStatus,
    aipifyLifecycle,
    generalReferralToken: slug && hasEligibleProductLink ? slug : null,
    referralChannel: slug ? "referral_link" : input.catalog.referralChannel,
    referralPathStyle: slug ? "growth" : input.catalog.referralPathStyle,
    promoteAllowedByProductKey,
    certificationStatusByProductKey,
    notice:
      input.catalog.notice === "partner_not_found" && input.profile.profileId
        ? input.catalog.products.length === 0
          ? "public_seller_catalog"
          : input.catalog.notice
        : input.catalog.notice,
    cspStatus: sale.cspStatus,
  };
}
