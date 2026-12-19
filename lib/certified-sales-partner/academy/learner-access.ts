/**
 * Academy learner access is separate from seller-portal and sales rights.
 * Pending applicants and membership-only sellers may train. Sales stay closed
 * until approval, certification, and the remaining commercial gates.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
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
  "applied",
  "pending",
  "certification_required",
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
  try {
    const admin = createServiceRoleClient();
    const [{ data: partner }, { data: profile }] = await Promise.all([
      admin.from("csp_partner_profiles").select("status").eq("auth_user_id", userId).maybeSingle(),
      admin
        .from("growth_partner_app_profiles")
        .select("partner_status")
        .eq("auth_user_id", userId)
        .maybeSingle(),
    ]);
    cspStatus = typeof partner?.status === "string" ? partner.status : null;
    publicStatus = typeof profile?.partner_status === "string" ? profile.partner_status : null;
  } catch {
    return { allowed: false, blocked: false, trainingStatus: null, membershipOnly: false };
  }

  if (isCspAcademyBlockedStatus(cspStatus) || isCspAcademyBlockedStatus(publicStatus)) {
    return {
      allowed: false,
      blocked: true,
      trainingStatus: cspStatus ?? publicStatus,
      membershipOnly: false,
    };
  }

  const trainingStatus = isCspAcademyTrainingStatus(cspStatus)
    ? cspStatus
    : isCspAcademyTrainingStatus(publicStatus)
      ? publicStatus
      : null;

  let membershipOnly = false;
  if (!trainingStatus) {
    const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase: input.supabase });
    membershipOnly = companies.length > 0;
  }

  return {
    allowed: Boolean(trainingStatus) || membershipOnly,
    blocked: false,
    trainingStatus,
    membershipOnly,
  };
}
