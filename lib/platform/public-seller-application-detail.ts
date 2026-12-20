import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  derivedPublicSellerApplicationRef,
  isPublicSellerProfileId,
  publicSellerProductSalesRightsGranted,
} from "@/lib/platform/public-seller-application-review";

export { isPublicSellerProfileId };

export type PublicSellerApplicationDetail = {
  profileId: string;
  applicationReference: string;
  customerNumber: string | null;
  customerStatus: string | null;
  customerMarkedRemoved: boolean;
  organizationId: string | null;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean | null;
  phoneCountryCode: string | null;
  phoneNumber: string | null;
  country: string | null;
  companyName: string | null;
  businessRegistrationNumber: string | null;
  address: string | null;
  signupSource: string | null;
  partnerStatus: string | null;
  certificationStatus: string | null;
  trainingProgressPct: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastDecisionStatus: string | null;
  lastDecisionReason: string | null;
  lastDecisionAt: string | null;
  cspPartnerStatus: string | null;
  productCertificationPassed: boolean;
  salesRightsOpen: boolean;
  applicantProvided: true;
};

export type PublicSellerApplicationDetailResult =
  | { kind: "found"; detail: PublicSellerApplicationDetail }
  | { kind: "not_found" }
  | { kind: "error" };

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function fetchPublicSellerApplicationDetail(
  profileId: string,
): Promise<PublicSellerApplicationDetailResult> {
  if (!isPublicSellerProfileId(profileId)) return { kind: "not_found" };
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("growth_partner_app_profiles")
      .select(
        "id, auth_user_id, organization_id, full_name, company_name, business_registration_number, country, address, phone_country_code, phone_number, email, partner_status, certification_status, training_progress_pct, profile_metadata, signup_source, created_at, updated_at",
      )
      .eq("id", profileId)
      .maybeSingle();
    if (error) return { kind: "error" };
    if (!data?.id) return { kind: "not_found" };

    const organizationId = str(data.organization_id);
    let customerNumber: string | null = null;
    let customerStatus: string | null = null;
    let customerMarkedRemoved = false;
    if (organizationId) {
      const customer = await admin
        .from("customers")
        .select("customer_number, status, company_name")
        .eq("id", organizationId)
        .maybeSingle();
      if (!customer.error && customer.data) {
        customerNumber = str(customer.data.customer_number);
        customerStatus = str(customer.data.status);
        const companyName = str(customer.data.company_name);
        customerMarkedRemoved = Boolean(companyName?.startsWith("[removed]"));
      }
    }

    let emailVerified: boolean | null = null;
    const authUserId = str(data.auth_user_id);
    if (authUserId) {
      try {
        const auth = await admin.auth.admin.getUserById(authUserId);
        emailVerified = auth.data?.user ? Boolean(auth.data.user.email_confirmed_at) : null;
      } catch {
        emailVerified = null;
      }
    }

    const metadata =
      data.profile_metadata && typeof data.profile_metadata === "object" && !Array.isArray(data.profile_metadata)
        ? (data.profile_metadata as Record<string, unknown>)
        : {};

    let cspPartnerStatus: string | null = null;
    let productCertificationPassed = false;
    if (authUserId) {
      const partner = await admin
        .from("csp_partner_profiles")
        .select("id, status")
        .eq("auth_user_id", authUserId)
        .maybeSingle();
      cspPartnerStatus = str(partner.data?.status);
      const partnerId = str(partner.data?.id);
      if (partnerId) {
        const certs = await admin
          .from("csp_product_certifications")
          .select("status")
          .eq("partner_id", partnerId)
          .eq("status", "passed")
          .limit(1);
        productCertificationPassed = Array.isArray(certs.data) && certs.data.length > 0;
      }
    }

    const partnerStatus = str(data.partner_status);
    const certificationStatus = str(data.certification_status);

    return {
      kind: "found",
      detail: {
        profileId: String(data.id),
        applicationReference: derivedPublicSellerApplicationRef(String(data.id)),
        customerNumber,
        customerStatus,
        customerMarkedRemoved,
        organizationId,
        fullName: str(data.full_name),
        email: str(data.email),
        emailVerified,
        phoneCountryCode: str(data.phone_country_code),
        phoneNumber: str(data.phone_number),
        country: str(data.country),
        companyName: str(data.company_name),
        businessRegistrationNumber: str(data.business_registration_number),
        address: str(data.address),
        signupSource: str(data.signup_source),
        partnerStatus,
        certificationStatus,
        trainingProgressPct: num(data.training_progress_pct),
        createdAt: str(data.created_at),
        updatedAt: str(data.updated_at),
        lastDecisionStatus: str(metadata.last_decision_status),
        lastDecisionReason: str(metadata.last_decision_reason),
        lastDecisionAt: str(metadata.last_decision_at),
        cspPartnerStatus,
        productCertificationPassed,
        salesRightsOpen: publicSellerProductSalesRightsGranted({
          partnerStatus,
          certificationStatus,
          cspStatus: cspPartnerStatus,
          productCertificationStatus: productCertificationPassed ? "passed" : null,
        }),
        applicantProvided: true,
      },
    };
  } catch {
    return { kind: "error" };
  }
}
