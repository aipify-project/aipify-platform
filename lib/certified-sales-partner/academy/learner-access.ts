/**
 * Academy learner access is separate from seller-portal and sales rights.
 * Four scopes stay distinct:
 * - Aipify sellers train in seller Academy only after program approval.
 * - Merchant sellers keep company Academy through authorized seller membership.
 * - Sales Partner module owners keep owner surfaces, not seller-program rights.
 * - Ordinary APP members keep tenant Academy, not seller-program eligibility.
 * A pending or blocked Aipify seller relation must not disable the other scopes.
 * Sales stay closed until approval, certification, and the remaining commercial gates.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { publicSellerRegistryBlocksApproval } from "@/lib/platform/public-seller-application-review";
import type { SupabaseClient } from "@supabase/supabase-js";

export const CSP_ACADEMY_BLOCKED_STATUSES = [
  "suspended",
  "rejected",
  "terminated",
  "declined",
] as const;

export const CSP_ACADEMY_TRAINING_STATUSES = [
  "approved",
  "active",
  "certified",
  "in_academy",
] as const;

export function isCspAcademyBlockedStatus(status: string | null | undefined): boolean {
  const value = String(status ?? "").trim().toLowerCase();
  return (CSP_ACADEMY_BLOCKED_STATUSES as readonly string[]).includes(value);
}

export function isCspAcademyTrainingStatus(status: string | null | undefined): boolean {
  const value = String(status ?? "").trim().toLowerCase();
  return (CSP_ACADEMY_TRAINING_STATUSES as readonly string[]).includes(value);
}

export type AcademyLearnerAccess = {
  allowed: boolean;
  blocked: boolean;
  trainingStatus: string | null;
  membershipOnly: boolean;
};

export async function resolveAcademyLearnerAccess(input: {
  supabase: SupabaseClient;
  authUserId: string;
}): Promise<AcademyLearnerAccess> {
  const userId = input.authUserId.trim();
  if (!userId) {
    return { allowed: false, blocked: false, trainingStatus: null, membershipOnly: false };
  }

  let cspStatus: string | null = null;
  let publicStatus: string | null = null;
  let registryCancelled = false;
  try {
    const admin = createServiceRoleClient();
    const [{ data: partner }, { data: profile }] = await Promise.all([
      admin.from("csp_partner_profiles").select("status").eq("auth_user_id", userId).maybeSingle(),
      admin
        .from("growth_partner_app_profiles")
        .select("partner_status, organization_id")
        .eq("auth_user_id", userId)
        .maybeSingle(),
    ]);
    cspStatus = typeof partner?.status === "string" ? partner.status : null;
    publicStatus = typeof profile?.partner_status === "string" ? profile.partner_status : null;
    const organizationId =
      typeof profile?.organization_id === "string" ? profile.organization_id : null;
    if (organizationId) {
      const customer = await admin
        .from("customers")
        .select("status, company_name")
        .eq("id", organizationId)
        .maybeSingle();
      const customerStatus = typeof customer.data?.status === "string" ? customer.data.status : null;
      const companyName =
        typeof customer.data?.company_name === "string" ? customer.data.company_name : null;
      registryCancelled = publicSellerRegistryBlocksApproval(
        customerStatus,
        Boolean(companyName?.startsWith("[removed]")),
      );
    }
  } catch {
    return { allowed: false, blocked: false, trainingStatus: null, membershipOnly: false };
  }

  const aipifyBlocked =
    registryCancelled ||
    isCspAcademyBlockedStatus(cspStatus) ||
    isCspAcademyBlockedStatus(publicStatus);
  const trainingStatus = !aipifyBlocked && isCspAcademyTrainingStatus(cspStatus)
    ? cspStatus
    : !aipifyBlocked && isCspAcademyTrainingStatus(publicStatus)
      ? publicStatus
      : null;

  const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase: input.supabase });
  const membership = companies.length > 0;
  const membershipOnly = membership && !trainingStatus;

  if (!trainingStatus && !membership) {
    return {
      allowed: false,
      blocked: aipifyBlocked,
      trainingStatus: cspStatus ?? publicStatus,
      membershipOnly: false,
    };
  }

  return {
    allowed: true,
    blocked: false,
    trainingStatus,
    membershipOnly,
  };
}
