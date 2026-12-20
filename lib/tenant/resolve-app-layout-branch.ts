import type { AppOrganizationContextState } from "@/lib/tenant/resolve-app-organization-context";

export type AppLayoutBranch = "shell" | "bootstrap" | "platform" | "personal";

const PERSONAL_WORKSPACE_STATES = new Set<AppOrganizationContextState>([
  "membership_missing",
  "organization_missing",
  "user_not_provisioned",
]);

/**
 * Sales Partner is an APP surface. Platform dual-role users completing Shopify
 * install / CIC onboarding must stay in APP bootstrap — never bounce to Platform Admin.
 */
export function isSalesPartnerAppSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/app/sales-partner" || pathname.startsWith("/app/sales-partner/");
}

/** Invite accept must remain reachable for authenticated invitees without an APP org. */
export function isSalesPartnerInviteAcceptSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/app/sales-partner/invite/accept" ||
    pathname.startsWith("/app/sales-partner/invite/accept/")
  );
}

/** Seller-only applicants must reach the seller workspace without a paid APP organization. */
export function isGrowthPartnerAppSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/app/growth-partner" || pathname.startsWith("/app/growth-partner/");
}

/** Company sellers take required sales courses without a paid APP organization. */
export function isAcademyLearnerSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/app/academy" ||
    pathname.startsWith("/app/academy?") ||
    pathname.startsWith("/app/academy/courses/")
  );
}

/** Seller-only accounts must reach profile and payout without a paid APP organization. */
export function isSellerAccountSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/app/profile" || pathname.startsWith("/app/profile/");
}

/** Notifications and support stay inside the seller APP shell without a paid workspace. */
export function isSellerSupportSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/app/notifications" ||
    pathname.startsWith("/app/notifications/") ||
    pathname === "/app/account/notifications" ||
    pathname.startsWith("/app/account/notifications/") ||
    pathname === "/app/account/notification-settings" ||
    pathname.startsWith("/app/account/notification-settings/") ||
    pathname === "/app/support" ||
    pathname.startsWith("/app/support/")
  );
}

export function isSellerAppSurface(pathname: string | null | undefined): boolean {
  return (
    isSalesPartnerAppSurface(pathname) ||
    isGrowthPartnerAppSurface(pathname) ||
    isAcademyLearnerSurface(pathname) ||
    isSellerAccountSurface(pathname) ||
    isSellerSupportSurface(pathname)
  );
}

/** Personal/base APP surfaces that do not require a paid company workspace. */
export function isPersonalWorkspaceSurface(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/app" ||
    pathname === "/app/" ||
    pathname === "/app/store" ||
    pathname.startsWith("/app/store/") ||
    pathname === "/app/profile" ||
    pathname.startsWith("/app/profile/") ||
    pathname === "/app/settings/company-profile" ||
    pathname === "/app/support/knowledge" ||
    pathname.startsWith("/app/support/knowledge/") ||
    pathname === "/app/academy" ||
    pathname.startsWith("/app/academy/courses/")
  );
}

export function isPersonalWorkspaceState(state: AppOrganizationContextState): boolean {
  return PERSONAL_WORKSPACE_STATES.has(state);
}

/**
 * Pure APP layout branch selector.
 * Ready / subscription_inactive / license_inactive keep the APP shell.
 * Authenticated users without a company membership get a personal workspace,
 * not an organization-missing error. Platform redirect applies only for
 * membership_missing with Platform access, and never for Sales Partner or
 * Growth Partner APP surfaces.
 */
export function resolveAppLayoutBranch(input: {
  state: AppOrganizationContextState;
  hasPlatformAccess: boolean;
  pathname?: string | null;
}): AppLayoutBranch {
  const { state, hasPlatformAccess, pathname } = input;

  if (state === "membership_missing" && hasPlatformAccess) {
    if (isSellerAppSurface(pathname)) {
      return "personal";
    }
    return "platform";
  }

  if (state === "ready" || state === "subscription_inactive" || state === "license_inactive") {
    return "shell";
  }

  if (isPersonalWorkspaceState(state) && !hasPlatformAccess) {
    return "personal";
  }

  if (state === "organization_missing" || state === "user_not_provisioned") {
    return "personal";
  }

  return "bootstrap";
}
