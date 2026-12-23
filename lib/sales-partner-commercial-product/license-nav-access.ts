/**
 * Nav authorization for Sales Partner / Growth Partners.
 * CSP partner identity AND/OR operational tenant_commercial license.
 * Dual membership is allowed — programs stay independent.
 * Never invent licenses. Never trust client claims.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  authUserHasSellerPanelAccess,
  userHasCspPartnerAccess,
} from "@/lib/certified-sales-partner/partner-access";
import {
  loadPublicSellerCanonicalProfile,
  publicSellerApprovedPortalAccess,
} from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerPendingReview } from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import { readTenantCommercialLicenseForOwner } from "./commercial-license-read";
import { readSellerAuthorizedCompaniesForPanel } from "./seller-authorized-companies-load";

export type SalesPartnerNavAccessSource =
  | "csp"
  | "tenant_commercial"
  | "tenant_seller"
  | "both"
  | "none";

export type SalesPartnerNavAccess = {
  /** True when either Growth Partners or commercial Sales Partner is authorized. */
  authorized: boolean;
  growthAuthorized: boolean;
  commercialAuthorized: boolean;
  merchantSellerAuthorized: boolean;
  pendingSellerApplication: boolean;
  source: SalesPartnerNavAccessSource;
};

/**
 * Server-side: authorize partner programs from authoritative entitlement.
 * Evaluate CSP and commercial independently.
 */
export async function resolveSalesPartnerNavAccess(
  supabase: SupabaseClient,
  authUserId: string,
  tenantId: string | null | undefined,
): Promise<SalesPartnerNavAccess> {
  const sellingAuthorized =
    (await userHasCspPartnerAccess(supabase, authUserId).catch(() => false)) === true;
  let approvedPublicSeller = false;
  let pendingSellerApplication = false;
  let profileReadFailed = false;
  try {
    approvedPublicSeller = await publicSellerApprovedPortalAccess(authUserId);
    const pendingProfile = await loadPublicSellerCanonicalProfile(authUserId);
    pendingSellerApplication = Boolean(
      pendingProfile && publicSellerPendingReview(pendingProfile) && !approvedPublicSeller,
    );
  } catch {
    // Read failure is not "no application" and must not drop independent commercial rights.
    profileReadFailed = true;
    approvedPublicSeller = false;
    pendingSellerApplication = false;
  }
  const growthAuthorized =
    sellingAuthorized ||
    approvedPublicSeller ||
    (!profileReadFailed &&
      !pendingSellerApplication &&
      (await authUserHasSellerPanelAccess(authUserId).catch(() => false)));

  let commercialAuthorized = false;
  if (tenantId) {
    try {
      const read = await readTenantCommercialLicenseForOwner(tenantId);
      commercialAuthorized = read.ready && read.mayOperate;
    } catch {
      // fail closed for commercial path only
    }
  }

  let merchantSellerAuthorized = false;
  try {
    const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
    // Only a verified active-membership list grants merchant seller navigation.
    // Failed, unauthorized, partial, and non-active related companies stay hidden.
    merchantSellerAuthorized =
      companiesRead.ok === true && companiesRead.companies.length > 0;
  } catch {
    merchantSellerAuthorized = false;
  }

  if (growthAuthorized && commercialAuthorized) {
    return {
      authorized: true,
      growthAuthorized: true,
      commercialAuthorized: true,
      merchantSellerAuthorized,
      pendingSellerApplication,
      source: "both",
    };
  }
  if (commercialAuthorized) {
    return {
      authorized: true,
      growthAuthorized: false,
      commercialAuthorized: true,
      merchantSellerAuthorized,
      pendingSellerApplication,
      source: "tenant_commercial",
    };
  }
  if (growthAuthorized) {
    return {
      authorized: true,
      growthAuthorized: true,
      commercialAuthorized: false,
      merchantSellerAuthorized,
      pendingSellerApplication,
      source: "csp",
    };
  }
  if (merchantSellerAuthorized) {
    return {
      authorized: true,
      growthAuthorized: false,
      commercialAuthorized: false,
      merchantSellerAuthorized: true,
      pendingSellerApplication,
      source: "tenant_seller",
    };
  }
  return {
    authorized: pendingSellerApplication,
    growthAuthorized: false,
    commercialAuthorized: false,
    merchantSellerAuthorized,
    pendingSellerApplication,
    source: pendingSellerApplication ? "csp" : "none",
  };
}

/**
 * Mine produkter / subscription ownership — paid tenant_commercial only.
 * CSP Growth Partner identity must never mark the commercial product as licensed.
 */
export async function resolveSalesPartnerCommercialProductAccess(
  tenantId: string | null | undefined,
): Promise<"licensed" | "not_licensed" | "unknown"> {
  if (!tenantId) return "not_licensed";
  try {
    const commercial = await readTenantCommercialLicenseForOwner(tenantId);
    if (!commercial.ready) {
      const { classifyCommercialEntitlementState } = await import(
        "./commercial-entitlement-state"
      );
      const state = classifyCommercialEntitlementState({
        ready: false,
        mayOperate: false,
        reason: commercial.reason,
      });
      return state === "TEMPORARILY_UNAVAILABLE" ? "unknown" : "not_licensed";
    }
    return commercial.mayOperate ? "licensed" : "not_licensed";
  } catch {
    return "unknown";
  }
}
