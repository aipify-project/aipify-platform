import "server-only";

import { readOfficialCustomerNumber } from "@/lib/platform-portal/official-customer-number";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getLocale } from "@/lib/i18n/get-locale";
import { getDashboardProfile } from "@/lib/tenant/get-profile";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import {
  publicSellerPendingReview,
  sellerApplicationStatusKey,
} from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import { resolveCustomerAvatarPointer } from "./avatar";
import { loadAccountCompanyProfile } from "./load-company-profile";
import { loadSellerRecruiterName } from "@/lib/app/load-seller-recruiter-name";
import { mergeSellerCompanyProjection } from "./seller-projection";
import {
  formatPersonalAddressLines,
  parsePersonalAddressMetadata,
} from "./personal-address";
import { buildAccountProfileView } from "./view-model";
import type { AccountProfileView } from "./types";

function avatarFromAuthMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  return resolveCustomerAvatarPointer((metadata as Record<string, unknown>).avatar_url);
}

/**
 * Load APP Profile / Customer relationship for the signed-in user only.
 * Never accepts client-supplied tenant or customer ids.
 */
export async function loadAccountProfileView(): Promise<AccountProfileView | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profile, orgResult] = await Promise.all([
    getDashboardProfile(supabase),
    supabase.rpc("get_app_organization_context"),
  ]);
  const context = parseAppOrganizationContext(orgResult.data);
  const sellerProfileRead = await tryLoadPublicSellerCanonicalProfile(user.id);
  const sellerProfile = sellerProfileRead.profile;
  const customerId =
    (context.state === "ready" ? context.customer_id : null) || sellerProfile?.organizationId || null;
  let officialCustomerNumber: string | null = null;
  let customerPhone: string | null = null;
  let recruiterName: string | null = null;
  let company = null;
  if (customerId) {
    try {
      const admin = createServiceRoleClient();
      const [{ data }, companyProfile] = await Promise.all([
        admin
          .from("customers")
          .select("customer_number, phone, company_name")
          .eq("id", customerId)
          .maybeSingle(),
        loadAccountCompanyProfile(admin, customerId),
      ]);
      officialCustomerNumber = readOfficialCustomerNumber(data?.customer_number);
      customerPhone = typeof data?.phone === "string" ? data.phone.trim() || null : null;
      recruiterName =
        (await loadSellerRecruiterName(sellerProfile?.organizationId)) ||
        (typeof data?.company_name === "string" ? data.company_name.trim() || null : null);
      company = companyProfile;
    } catch {
      officialCustomerNumber = null;
      customerPhone = null;
      company = null;
    }
  }
  const sellerCompany = mergeSellerCompanyProjection(company, sellerProfile);
  company = sellerCompany.company;
  const role = (profile?.user.role ?? context.user_role ?? "").toLowerCase();
  const canOpenCompanySettings = role.includes("owner") || role.includes("admin");

  const metadata =
    user.user_metadata && typeof user.user_metadata === "object" && !Array.isArray(user.user_metadata)
      ? (user.user_metadata as Record<string, unknown>)
      : {};
  const metadataPhone =
    typeof metadata.phone === "string" ? metadata.phone.trim() || null : null;
  const authPhone = (user.phone ?? "").trim() || metadataPhone;
  const phone = (authPhone || sellerProfile?.phone || customerPhone || null)?.replace(/\s+/g, "") || null;
  const personalAddress = parsePersonalAddressMetadata(metadata);
  const personalAddressLines = formatPersonalAddressLines(personalAddress);
  const personalAddressEditable = !personalAddress.confirmedAt;

  let sellerPayoutAvailable = Boolean(sellerProfile);
  const sellerApplicant = Boolean(sellerProfile);
  const sellerPendingReview = Boolean(sellerProfile && publicSellerPendingReview(sellerProfile));
  try {
    const access = await resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    });
    sellerPayoutAvailable =
      sellerApplicant ||
      (access.kind === "allowed" &&
        (access.source === "csp" ||
          access.source === "growth" ||
          access.source === "tenant_commercial" ||
          access.source === "tenant_seller"));
  } catch {
    sellerPayoutAvailable = sellerApplicant;
  }

  const locale = await getLocale();

  return buildAccountProfileView({
    locale,
    user: profile?.user ?? null,
    loginEmail: user.email ?? null,
    phone,
    phoneFromAuth: Boolean(authPhone),
    updatedAt: user.updated_at ?? null,
    avatarUrl: avatarFromAuthMetadata(user.user_metadata),
    context,
    company,
    canOpenCompanySettings,
    officialCustomerNumber,
    personalAddressLines,
    personalAddressEditable,
    personalAddressStreet: personalAddress.street || null,
    personalAddressPostalCode: personalAddress.postalCode || null,
    personalAddressCity: personalAddress.city || null,
    personalAddressCountry: personalAddress.country || null,
    sellerPayoutAvailable,
    sellerApplicant,
    sellerPendingReview,
    sellerApplicationReference: sellerProfile?.applicationReference ?? null,
    sellerStatus: sellerProfile ? sellerApplicationStatusKey(sellerProfile) : null,
    sellerCertification: sellerProfile?.certificationStatus ?? null,
    recruiterName,
    workspaceFallback: recruiterName,
    companySubmittedNotVerified: sellerCompany.submittedNotVerified,
  });
}
