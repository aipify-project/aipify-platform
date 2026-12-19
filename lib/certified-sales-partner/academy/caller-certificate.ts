/**
 * SERVER-ONLY: resolve the authenticated seller's own certification for download.
 * Never accepts a partner id from the client. Company certificates also require
 * an authorized relationship to the course issuer organization.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { isAcademyProductId } from "./product-labels";
import { isCompanyAcademyProductKey } from "./product-key";
import { loadPublishedCoreCourse } from "./core-question-bank";
import { resolveAuthorizedCompanyIssuerIdentity } from "./company-issuer-identity";
import { deriveCspCertificateId } from "./certificate";

const BLOCKED_PARTNER_STATUSES = new Set(["suspended", "rejected", "terminated", "declined"]);

export type CallerAcademyPartner = {
  partnerId: string;
  status: string;
  displayName: string | null;
};

export type CallerPassedCertificate = {
  partnerId: string;
  partnerStatus: string;
  partnerDisplayName: string | null;
  productKey: string;
  passedAt: string;
  score: number | null;
  certificateId: string;
  issuerKind: "platform" | "company";
  issuerOrganizationId: string | null;
  courseTitle: string | null;
};

export async function resolveCallerAcademyPartner(
  authUserId: string,
  supabase?: SupabaseClient,
): Promise<CallerAcademyPartner | null> {
  const userId = authUserId.trim();
  if (!userId) return null;
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("csp_partner_profiles")
      .select("id, status, display_name")
      .eq("auth_user_id", userId)
      .maybeSingle();
    if (error) return null;
    if (data?.id && typeof data.id === "string") {
      const status = typeof data.status === "string" ? data.status : "";
      if (BLOCKED_PARTNER_STATUSES.has(status)) return null;
      return {
        partnerId: data.id,
        status,
        displayName: typeof data.display_name === "string" ? data.display_name : null,
      };
    }

    const { data: profile } = await admin
      .from("growth_partner_app_profiles")
      .select("partner_status, full_name")
      .eq("auth_user_id", userId)
      .maybeSingle();
    const publicStatus = typeof profile?.partner_status === "string" ? profile.partner_status : "";
    if (BLOCKED_PARTNER_STATUSES.has(publicStatus)) return null;
    if (publicStatus) {
      return {
        partnerId: userId,
        status: publicStatus,
        displayName: typeof profile?.full_name === "string" ? profile.full_name : null,
      };
    }

    if (!supabase) return null;
    const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase });
    if (companies.length === 0) return null;
    return {
      partnerId: userId,
      status: "membership",
      displayName: null,
    };
  } catch {
    return null;
  }
}

async function sellerAuthorizedForIssuer(input: {
  supabase: SupabaseClient;
  issuerOrganizationId: string;
}): Promise<boolean> {
  const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase: input.supabase });
  return companies.some((company) => company.companyId === input.issuerOrganizationId);
}

export async function loadCallerPassedCertificate(input: {
  supabase: SupabaseClient;
  authUserId: string;
  productKey: string;
  locale?: string;
}): Promise<CallerPassedCertificate | null> {
  const productKey = input.productKey.trim().toLowerCase();
  const partner = await resolveCallerAcademyPartner(input.authUserId, input.supabase);
  if (!partner) return null;

  const companyTrack = isCompanyAcademyProductKey(productKey);
  let issuerKind: "platform" | "company" = "platform";
  let issuerOrganizationId: string | null = null;
  let courseTitle: string | null = null;

  if (companyTrack) {
    const course = await loadPublishedCoreCourse({
      productKey,
      publishedOnly: false,
    });
    if (!course || course.issuerKind !== "company" || !course.issuerOrganizationId) {
      return null;
    }
    const authorized = await sellerAuthorizedForIssuer({
      supabase: input.supabase,
      issuerOrganizationId: course.issuerOrganizationId,
    });
    if (!authorized) return null;
    issuerKind = "company";
    issuerOrganizationId = course.issuerOrganizationId;
    courseTitle = course.title;
  } else if (!isAcademyProductId(productKey)) {
    return null;
  }

  try {
    const admin = createServiceRoleClient();
    const { data: product } = await admin
      .from("csp_sales_products")
      .select("id")
      .eq("product_key", productKey)
      .maybeSingle();
    if (!product?.id) return null;

    const { data: row } = await admin
      .from("csp_product_certifications")
      .select("status, passed_at, score")
      .eq("product_id", product.id)
      .eq("partner_id", partner.partnerId)
      .maybeSingle();
    let certRow = row;
    if (!certRow) {
      const fallback = await admin
        .from("csp_product_certifications")
        .select("status, passed_at, score")
        .eq("product_id", product.id)
        .eq("learner_auth_user_id", input.authUserId)
        .maybeSingle();
      certRow = fallback.error ? null : fallback.data;
    }
    if (!certRow || certRow.status !== "passed" || typeof certRow.passed_at !== "string" || !certRow.passed_at) {
      return null;
    }

    return {
      partnerId: partner.partnerId,
      partnerStatus: partner.status,
      partnerDisplayName: partner.displayName,
      productKey,
      passedAt: certRow.passed_at,
      score: typeof certRow.score === "number" ? certRow.score : null,
      certificateId: deriveCspCertificateId(partner.partnerId, productKey),
      issuerKind,
      issuerOrganizationId,
      courseTitle,
    };
  } catch {
    return null;
  }
}

export async function listCallerAcademyCertificates(input: {
  supabase: SupabaseClient;
  authUserId: string;
}): Promise<{
  partner: CallerAcademyPartner | null;
  certificates: CallerPassedCertificate[];
}> {
  const partner = await resolveCallerAcademyPartner(input.authUserId, input.supabase);
  if (!partner) return { partner: null, certificates: [] };

  try {
    const admin = createServiceRoleClient();
    const { data: partnerRows } = await admin
      .from("csp_product_certifications")
      .select("status, passed_at, score, product_id")
      .eq("partner_id", partner.partnerId)
      .eq("status", "passed");
    const learnerRows = await admin
      .from("csp_product_certifications")
      .select("status, passed_at, score, product_id")
      .eq("learner_auth_user_id", input.authUserId)
      .eq("status", "passed");
    const seen = new Set<string>();
    const rows = [
      ...(Array.isArray(partnerRows) ? partnerRows : []),
      ...(!learnerRows.error && Array.isArray(learnerRows.data) ? learnerRows.data : []),
    ].filter((row) => {
      const productId = typeof row.product_id === "string" ? row.product_id : "";
      if (!productId || seen.has(productId)) return false;
      seen.add(productId);
      return true;
    });
    if (rows.length === 0) {
      return { partner, certificates: [] };
    }

    const productIds = rows
      .map((row) => (typeof row.product_id === "string" ? row.product_id : null))
      .filter((id): id is string => Boolean(id));
    if (productIds.length === 0) return { partner, certificates: [] };

    const { data: products } = await admin
      .from("csp_sales_products")
      .select("id, product_key")
      .in("id", productIds);
    const keyById = new Map<string, string>();
    for (const product of products ?? []) {
      if (typeof product.id === "string" && typeof product.product_key === "string") {
        keyById.set(product.id, product.product_key);
      }
    }

    const certificates: CallerPassedCertificate[] = [];
    for (const row of rows) {
      const productId = typeof row.product_id === "string" ? row.product_id : "";
      const productKey = keyById.get(productId);
      if (!productKey || typeof row.passed_at !== "string") continue;
      const loaded = await loadCallerPassedCertificate({
        supabase: input.supabase,
        authUserId: input.authUserId,
        productKey,
      });
      if (loaded) certificates.push(loaded);
    }
    return { partner, certificates };
  } catch {
    return { partner, certificates: [] };
  }
}

export async function resolveCompanyCertificateIssuer(issuerOrganizationId: string) {
  return resolveAuthorizedCompanyIssuerIdentity(issuerOrganizationId);
}
