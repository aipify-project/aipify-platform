/**
 * Canonical CSP seller relationship for public applicants.
 * Academy never creates a CSP partner. Public signup and later seller
 * sessions use the existing CSP register writer. Platform approval then
 * promotes that same partner so product links can open after certification.
 */
import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";
import {
  derivedPublicSellerApplicationRef,
  publicSellerApplicationNeedsReview,
  publicSellerProgramApproved,
  publicSellerRegistryBlocksApproval,
} from "@/lib/platform/public-seller-application-review";
import { readSharedSellerOptionalFieldsFromMetadata } from "@/lib/growth-partner-signup/optional-application-read";
import type { SellerGender } from "@/lib/growth-partner-signup/shared-application-fields";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const BLOCKED_PUBLIC = new Set(["suspended", "rejected", "revoked", "cancelled", "inactive"]);
const BLOCKED_CSP = new Set(["suspended", "rejected", "terminated", "declined"]);

export type PublicSellerCanonicalProfile = {
  profileId: string;
  authUserId: string;
  organizationId: string | null;
  fullName: string | null;
  country: string | null;
  companyName: string | null;
  applicationReference: string | null;
  registrationNumber: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  salesBackground: string | null;
  gender: SellerGender | null;
  partnerStatus: string | null;
  certificationStatus: string | null;
  primaryLinkSlug: string | null;
  customerStatus: string | null;
  customerMarkedRemoved: boolean;
  trainingProgressPct: number | null;
};

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function loadPublicSellerCanonicalProfileUncached(
  authUserId: string,
): Promise<PublicSellerCanonicalProfile | null> {
  const userId = authUserId.trim();
  if (!userId) return null;
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("growth_partner_app_profiles")
      .select(
        "id, auth_user_id, organization_id, full_name, country, company_name, business_registration_number, address, phone_country_code, phone_number, partner_status, certification_status, primary_link_slug, training_progress_pct, profile_metadata",
      )
      .eq("auth_user_id", userId)
      .maybeSingle();
    if (error) {
      throw new Error("public_seller_profile_read_failed");
    }
    if (!data?.id || typeof data.auth_user_id !== "string") return null;

    const organizationId = asText(data.organization_id);
    let customerStatus: string | null = null;
    let customerMarkedRemoved = false;
    let website: string | null = null;
    if (organizationId) {
      const [customer, registration] = await Promise.all([
        admin
          .from("customers")
          .select("status, company_name")
          .eq("id", organizationId)
          .maybeSingle(),
        admin
          .from("organization_registration_profiles")
          .select("website")
          .eq("customer_id", organizationId)
          .maybeSingle(),
      ]);
      if (customer.error || registration.error) {
        throw new Error("public_seller_registry_read_failed");
      }
      customerStatus = asText(customer.data?.status);
      const companyName = asText(customer.data?.company_name);
      customerMarkedRemoved = Boolean(companyName?.startsWith("[removed]"));
      website = asText(registration.data?.website);
    }

    const phone = [asText(data.phone_country_code), asText(data.phone_number)]
      .filter(Boolean)
      .join(" ")
      .trim() || null;
    const optionalFields = readSharedSellerOptionalFieldsFromMetadata(data.profile_metadata);

    return {
      profileId: String(data.id),
      authUserId: data.auth_user_id,
      organizationId,
      fullName: asText(data.full_name),
      country: asText(data.country),
      companyName: asText(data.company_name),
      applicationReference: derivedPublicSellerApplicationRef(String(data.id)),
      registrationNumber: asText(data.business_registration_number),
      address: asText(data.address),
      phone,
      website,
      salesBackground: optionalFields.salesBackground,
      gender: optionalFields.gender,
      partnerStatus: asText(data.partner_status),
      certificationStatus: asText(data.certification_status),
      primaryLinkSlug: asText(data.primary_link_slug),
      customerStatus,
      customerMarkedRemoved,
      trainingProgressPct:
        typeof data.training_progress_pct === "number" && Number.isFinite(data.training_progress_pct)
          ? Math.max(0, Math.min(100, Math.floor(data.training_progress_pct)))
          : null,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("public_seller_")) {
      throw error;
    }
    throw new Error("public_seller_profile_read_failed");
  }
}

/** Request-scoped canonical profile read. One retry absorbs a transient Core blip. */
export const loadPublicSellerCanonicalProfile = cache(
  async (authUserId: string): Promise<PublicSellerCanonicalProfile | null> => {
    try {
      return await loadPublicSellerCanonicalProfileUncached(authUserId);
    } catch {
      return await loadPublicSellerCanonicalProfileUncached(authUserId);
    }
  },
);

export async function tryLoadPublicSellerCanonicalProfile(
  authUserId: string,
): Promise<
  | { ok: true; profile: PublicSellerCanonicalProfile | null }
  | { ok: false; profile: null }
> {
  try {
    return { ok: true, profile: await loadPublicSellerCanonicalProfile(authUserId) };
  } catch {
    return { ok: false, profile: null };
  }
}

export function publicSellerRegistryEligible(profile: PublicSellerCanonicalProfile): boolean {
  if (!profile.organizationId) return false;
  return !publicSellerRegistryBlocksApproval(profile.customerStatus, profile.customerMarkedRemoved);
}

/** Cancelled or removed registry stays visible as cancelled. It is not restored. */
export function publicSellerRegistryCancelled(profile: PublicSellerCanonicalProfile): boolean {
  return Boolean(profile.organizationId && !publicSellerRegistryEligible(profile));
}

export async function publicSellerCancelledRegistryStatusAccess(
  authUserId: string,
): Promise<boolean> {
  const profile = await loadPublicSellerCanonicalProfile(authUserId);
  return Boolean(profile && publicSellerRegistryCancelled(profile));
}

/** Any saved public application resumes the seller APP journey. Sales stay separate. */
export async function publicSellerExistingApplicationAccess(
  authUserId: string,
): Promise<boolean> {
  return Boolean(await loadPublicSellerCanonicalProfile(authUserId));
}

export async function publicSellerApprovedPortalAccess(authUserId: string): Promise<boolean> {
  const profile = await loadPublicSellerCanonicalProfile(authUserId);
  if (!profile) return false;
  if (!publicSellerRegistryEligible(profile)) return false;
  if (BLOCKED_PUBLIC.has((profile.partnerStatus ?? "").toLowerCase())) return false;
  return publicSellerProgramApproved(profile.partnerStatus);
}

/**
 * Pending public applicants may open application status, profile, and payout setup.
 * Operational seller Academy for this new journey opens after approval.
 * Cancelled or removed registry rows stay closed. Sales rights stay separate.
 */
export async function publicSellerApplicantPanelAccess(authUserId: string): Promise<boolean> {
  const profile = await loadPublicSellerCanonicalProfile(authUserId);
  if (!profile) return false;
  if (profile.organizationId && !publicSellerRegistryEligible(profile)) return false;
  const status = (profile.partnerStatus ?? "").toLowerCase();
  if (BLOCKED_PUBLIC.has(status)) return false;
  if (publicSellerProgramApproved(profile.partnerStatus)) return publicSellerRegistryEligible(profile);
  return (
    status === "certification_required" ||
    status === "pending" ||
    status === "registered" ||
    status === "under_review" ||
    status === "needs_information" ||
    status === "applied"
  );
}

async function loadCspPartner(authUserId: string): Promise<{ id: string; status: string } | null> {
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("csp_partner_profiles")
      .select("id, status")
      .eq("auth_user_id", authUserId)
      .maybeSingle();
    if (error || !data?.id || typeof data.id !== "string") return null;
    return { id: data.id, status: typeof data.status === "string" ? data.status : "" };
  } catch {
    return null;
  }
}

export type PublicSellerPublishedCatalogSeed = {
  partnerId: string;
  partnerStatus: string | null;
  products: Array<{
    id: string;
    productKey: string;
    currency: string | null;
    fixedCommissionAmount: number | null;
    certificationStatus: string | null;
  }>;
  certifications: Array<{
    productId: string;
    productKey: string;
    status: string | null;
  }>;
};

function asAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

/**
 * Published Core SALE products for an eligible public seller when overview
 * still has no CSP row. Cancelled or removed registry rows stay empty.
 * Display certification prefers the bound CSP partner_id, then the learner row.
 * Product sale still requires the partner-bound passed certificate.
 */
export async function loadEligiblePublicSellerPublishedCatalogSeed(
  authUserId: string,
): Promise<PublicSellerPublishedCatalogSeed | null> {
  let profile: PublicSellerCanonicalProfile | null = null;
  try {
    profile = await loadPublicSellerCanonicalProfile(authUserId);
  } catch {
    return null;
  }
  if (!profile || !publicSellerRegistryEligible(profile)) return null;
  if (BLOCKED_PUBLIC.has((profile.partnerStatus ?? "").toLowerCase())) return null;

  try {
    const admin = createServiceRoleClient();
    const partner = await loadCspPartner(authUserId);
    const { data: products, error } = await admin
      .from("csp_sales_products")
      .select("id, product_key, currency, fixed_commission_amount, published")
      .eq("published", true)
      .order("product_key");
    if (error || !Array.isArray(products) || products.length === 0) return null;

    const productIds = products
      .map((row) => (typeof row.id === "string" ? row.id : null))
      .filter((id): id is string => Boolean(id));
    const certByProductId = new Map<string, string>();
    if (productIds.length > 0) {
      if (partner?.id) {
        const bound = await admin
          .from("csp_product_certifications")
          .select("product_id, status")
          .eq("partner_id", partner.id)
          .in("product_id", productIds);
        for (const row of bound.data ?? []) {
          if (typeof row.product_id === "string" && typeof row.status === "string") {
            certByProductId.set(row.product_id, row.status);
          }
        }
      }
      const learner = await admin
        .from("csp_product_certifications")
        .select("product_id, status")
        .eq("learner_auth_user_id", authUserId)
        .in("product_id", productIds);
      for (const row of learner.data ?? []) {
        if (typeof row.product_id !== "string" || typeof row.status !== "string") continue;
        if (!certByProductId.has(row.product_id)) certByProductId.set(row.product_id, row.status);
      }
    }

    const seedProducts = [];
    const certifications = [];
    for (const row of products) {
      if (typeof row.id !== "string" || typeof row.product_key !== "string" || !row.product_key) continue;
      const certificationStatus = certByProductId.get(row.id) ?? "not_started";
      seedProducts.push({
        id: row.id,
        productKey: row.product_key,
        currency: asText(row.currency),
        fixedCommissionAmount: asAmount(row.fixed_commission_amount),
        certificationStatus,
      });
      certifications.push({
        productId: row.id,
        productKey: row.product_key,
        status: certificationStatus,
      });
    }
    if (seedProducts.length === 0) return null;
    return {
      partnerId: partner?.id ?? profile.profileId,
      partnerStatus: partner?.status ?? profile.partnerStatus,
      products: seedProducts,
      certifications,
    };
  } catch {
    return null;
  }
}

/** Bound partner certificates win. Learner-only rows remain visible until Agent 7 bind. */
export async function loadPublicSellerCertificationStatusByProductKey(
  authUserId: string,
): Promise<Record<string, string>> {
  const statuses: Record<string, string> = {};
  try {
    const admin = createServiceRoleClient();
    const partner = await loadCspPartner(authUserId);
    const learner = await admin
      .from("csp_product_certifications")
      .select("product_id, status")
      .eq("learner_auth_user_id", authUserId);
    const bound = partner?.id
      ? await admin
          .from("csp_product_certifications")
          .select("product_id, status")
          .eq("partner_id", partner.id)
      : { data: [] as Array<{ product_id?: unknown; status?: unknown }> };
    const productIds = new Set<string>();
    for (const row of [...(learner.data ?? []), ...(bound.data ?? [])]) {
      if (typeof row.product_id === "string") productIds.add(row.product_id);
    }
    if (productIds.size === 0) return statuses;
    const { data: products } = await admin
      .from("csp_sales_products")
      .select("id, product_key")
      .in("id", [...productIds]);
    const keyById = new Map<string, string>();
    for (const product of products ?? []) {
      if (typeof product.id === "string" && typeof product.product_key === "string") {
        keyById.set(product.id, product.product_key);
      }
    }
    for (const row of learner.data ?? []) {
      const key = typeof row.product_id === "string" ? keyById.get(row.product_id) : null;
      if (key && typeof row.status === "string") statuses[key] = row.status;
    }
    for (const row of bound.data ?? []) {
      const key = typeof row.product_id === "string" ? keyById.get(row.product_id) : null;
      if (key && typeof row.status === "string") statuses[key] = row.status;
    }
    return statuses;
  } catch {
    return statuses;
  }
}

/** Create the canonical CSP row for an eligible public applicant. Never opens sales. */
export async function ensureCanonicalCspPartnerForPublicSeller(input: {
  supabase: SupabaseClient;
  authUserId: string;
}): Promise<{ partnerId: string | null; status: string | null }> {
  let profile: PublicSellerCanonicalProfile | null = null;
  try {
    profile = await loadPublicSellerCanonicalProfile(input.authUserId);
  } catch {
    return { partnerId: null, status: null };
  }
  if (!profile || !publicSellerRegistryEligible(profile)) {
    return { partnerId: null, status: null };
  }
  if (BLOCKED_PUBLIC.has((profile.partnerStatus ?? "").toLowerCase())) {
    return { partnerId: null, status: null };
  }

  const existing = await loadCspPartner(input.authUserId);
  if (existing) return { partnerId: existing.id, status: existing.status };

  const fullName = profile.fullName ?? "";
  const country = (profile.country ?? "").toUpperCase();
  if (fullName.length < 2 || !/^[A-Z]{2}$/.test(country)) {
    return { partnerId: null, status: null };
  }

  // Production register writer requires submitted company identity from the
  // canonical application. Name and country alone leave the partner row missing,
  // so payout bank save cannot start while the application is under review.
  const legalBusinessName = profile.companyName ?? "";
  const businessRegistrationNumber = profile.registrationNumber ?? "";
  if (legalBusinessName.length < 2 || businessRegistrationNumber.length < 2) {
    return { partnerId: null, status: null };
  }

  const registered = await callCspRpc(input.supabase, "csp_register_partner_application", {
    p_payload: {
      fullName,
      country,
      legalBusinessName,
      businessRegistrationNumber,
      address: profile.address,
      phone: profile.phone,
      termsAccepted: true,
      certificationUnderstood: true,
      infoAccurateConfirmed: true,
    },
  });
  if (!registered.ready || !registered.data || typeof registered.data !== "object") {
    const again = await loadCspPartner(input.authUserId);
    return { partnerId: again?.id ?? null, status: again?.status ?? null };
  }
  const row = registered.data as Record<string, unknown>;
  return {
    partnerId: typeof row.partner_id === "string" ? row.partner_id : null,
    status: typeof row.status === "string" ? row.status : "under_review",
  };
}

export async function syncAcademyLearnerCertification(supabase: SupabaseClient): Promise<void> {
  try {
    await supabase.rpc("csp_sync_academy_learner_certification");
  } catch {
    // Dual-gate sync stays fail-closed when the RPC is unavailable.
  }
}

/**
 * Platform approval promotes the existing CSP partner to a selling status.
 * Sales still stay closed until certification and the product certificate pass.
 */
export async function promoteCanonicalCspAfterPublicApproval(input: {
  supabase: SupabaseClient;
  profileId: string;
}): Promise<void> {
  try {
    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("growth_partner_app_profiles")
      .select("auth_user_id, organization_id, partner_status")
      .eq("id", input.profileId)
      .maybeSingle();
    const authUserId = asText(profile?.auth_user_id);
    if (!authUserId || !publicSellerProgramApproved(asText(profile?.partner_status))) return;

    const loaded = await loadPublicSellerCanonicalProfile(authUserId);
    if (!loaded || !publicSellerRegistryEligible(loaded)) return;

    const partner = await loadCspPartner(authUserId);
    if (!partner || BLOCKED_CSP.has(partner.status.toLowerCase())) return;
    if (isCspPublicSellingStatus(partner.status)) return;

    await callCspRpc(input.supabase, "csp_set_partner_status", {
      p_partner_id: partner.id,
      p_status: "active",
      p_reason: "Public seller program approval",
    });
  } catch {
    // Approval itself already succeeded. Selling promotion stays fail-closed.
  }
}

/**
 * CSP promotion can currently remap an approved, still-uncertified seller
 * back to a review status. Reassert the already committed approval once.
 * This is not a new operator decision and must not send a second mail.
 */
export async function reassertPublicSellerApprovalAfterCspPromote(input: {
  supabase: SupabaseClient;
  profileId: string;
  idempotencyKey?: string | null;
}): Promise<{ restored: boolean; partnerStatus: string | null }> {
  try {
    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("growth_partner_app_profiles")
      .select("partner_status, profile_metadata")
      .eq("id", input.profileId)
      .maybeSingle();
    const partnerStatus = asText(profile?.partner_status);
    if (publicSellerProgramApproved(partnerStatus)) {
      return { restored: false, partnerStatus };
    }
    if (!publicSellerApplicationNeedsReview(partnerStatus)) {
      return { restored: false, partnerStatus };
    }
    const metadata =
      profile?.profile_metadata &&
      typeof profile.profile_metadata === "object" &&
      !Array.isArray(profile.profile_metadata)
        ? (profile.profile_metadata as Record<string, unknown>)
        : {};
    if (asText(metadata.last_decision_status) !== "approved") {
      return { restored: false, partnerStatus };
    }

    const restoreKey = `${(input.idempotencyKey ?? `platform-decide-${input.profileId}-approved`).trim()}:reassert-after-csp-promote`;
    const { data, error } = await input.supabase.rpc("decide_platform_public_seller_application", {
      p_profile_id: input.profileId,
      p_status: "approved",
      p_reason: null,
      p_idempotency_key: restoreKey,
    });
    if (error) return { restored: false, partnerStatus };
    const row =
      data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
    const restoredStatus = asText(row.partner_status) ?? partnerStatus;
    return {
      restored: row.ok === true && publicSellerProgramApproved(restoredStatus),
      partnerStatus: restoredStatus,
    };
  } catch {
    return { restored: false, partnerStatus: null };
  }
}

export async function preparePublicSellerSalesJourney(input: {
  supabase: SupabaseClient;
  authUserId: string;
}): Promise<PublicSellerCanonicalProfile | null> {
  await syncAcademyLearnerCertification(input.supabase);
  const profile = await loadPublicSellerCanonicalProfile(input.authUserId);
  if (!profile) return null;
  await ensureCanonicalCspPartnerForPublicSeller(input);
  await syncAcademyLearnerCertification(input.supabase);
  return loadPublicSellerCanonicalProfile(input.authUserId);
}

export async function loadPublicSellerProductSaleState(authUserId: string): Promise<{
  profile: PublicSellerCanonicalProfile | null;
  cspStatus: string | null;
  productCertificationPassed: boolean;
  learnerCertificationPassed: boolean;
  passedProductKeys: string[];
}> {
  let profile: PublicSellerCanonicalProfile | null = null;
  try {
    profile = await loadPublicSellerCanonicalProfile(authUserId);
  } catch {
    return {
      profile: null,
      cspStatus: null,
      productCertificationPassed: false,
      learnerCertificationPassed: false,
      passedProductKeys: [],
    };
  }
  const partner = await loadCspPartner(authUserId);
  try {
    const admin = createServiceRoleClient();
    const learnerRows = await admin
      .from("csp_product_certifications")
      .select("status, product_id")
      .eq("learner_auth_user_id", authUserId)
      .eq("status", "passed");
    const learnerCertificationPassed =
      !learnerRows.error && Array.isArray(learnerRows.data) && learnerRows.data.length > 0;

    if (!partner) {
      return {
        profile,
        cspStatus: null,
        productCertificationPassed: false,
        learnerCertificationPassed,
        passedProductKeys: [],
      };
    }

    const partnerRows = await admin
      .from("csp_product_certifications")
      .select("status, product_id")
      .eq("partner_id", partner.id)
      .eq("status", "passed");
    const productIds = (Array.isArray(partnerRows.data) ? partnerRows.data : [])
      .map((row) => (typeof row.product_id === "string" ? row.product_id : ""))
      .filter(Boolean);
    let passedProductKeys: string[] = [];
    if (productIds.length > 0) {
      const products = await admin
        .from("csp_sales_products")
        .select("id, product_key")
        .in("id", productIds);
      passedProductKeys = (products.data ?? [])
        .map((row) => (typeof row.product_key === "string" ? row.product_key : ""))
        .filter(Boolean);
    }
    return {
      profile,
      cspStatus: partner.status,
      productCertificationPassed: productIds.length > 0,
      learnerCertificationPassed: learnerCertificationPassed || productIds.length > 0,
      passedProductKeys,
    };
  } catch {
    return {
      profile,
      cspStatus: partner?.status ?? null,
      productCertificationPassed: false,
      learnerCertificationPassed: false,
      passedProductKeys: [],
    };
  }
}
