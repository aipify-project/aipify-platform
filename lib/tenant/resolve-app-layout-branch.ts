import type { AppOrganizationContextState } from "@/lib/tenant/resolve-app-organization-context";

export type AppLayoutBranch = "shell" | "bootstrap" | "platform";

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

/**
 * Pure APP layout branch selector.
 * Only ready / subscription_inactive / license_inactive keep the APP shell.
 * Platform redirect applies only for membership_missing with Platform access,
 * and never for Sales Partner APP surfaces (merchant / CIC post-install).
 * Everything else falls back safely to bootstrap.
 */
export function resolveAppLayoutBranch(input: {
  state: AppOrganizationContextState;
  hasPlatformAccess: boolean;
  pathname?: string | null;
}): AppLayoutBranch {
  const { state, hasPlatformAccess, pathname } = input;

  if (state === "membership_missing" && hasPlatformAccess) {
    if (isSalesPartnerAppSurface(pathname) || isGrowthPartnerAppSurface(pathname)) {
      return "bootstrap";
    }
    return "platform";
  }

  if (state === "ready" || state === "subscription_inactive" || state === "license_inactive") {
    return "shell";
  }

  return "bootstrap";
}
