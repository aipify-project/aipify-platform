import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { parseCustomerLicenseCenter } from "@/lib/license/types";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { createAccessCorrelationId } from "./correlation";
import { resolveAccessControlPlaneSnapshot } from "./resolve-snapshot";
import {
  applyTenantModuleLookup,
  KOMPIS_BEDRIFT_MODULE_KEY,
  WEBSITE_KOMPIS_MODULE_KEY,
} from "./tenant-module-lookup";
import type {
  AccessControlPlaneSnapshot,
  AccessLicenseServiceStatus,
  AccessSubscriptionStatus,
} from "./types";

function mapLicenseStatus(raw: string | undefined): AccessLicenseServiceStatus {
  if (raw === "active" || raw === "grace_period" || raw === "paused") return raw;
  return "unknown";
}

function mapSubscriptionStatus(raw: string | null | undefined): AccessSubscriptionStatus {
  const s = (raw ?? "").toLowerCase();
  if (s === "active" || s === "lifetime") return "active";
  if (s === "trialing" || s === "trial") return "trialing";
  if (s === "past_due" || s === "overdue") return "past_due";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "expired") return "expired";
  return "unknown";
}

/**
 * Generic loader (no server-only imports — safe via access-control-plane barrel).
 * APP layout prefers `loadRequestAccessControlPlaneSnapshot` for request-scoped dedupe.
 */
export async function loadAccessControlPlaneSnapshot(
  supabase: SupabaseClient
): Promise<AccessControlPlaneSnapshot> {
  const correlationId = createAccessCorrelationId();
  let user = await getAuthenticatedUserFromSession(supabase);
  if (!user) {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  }

  if (!user) {
    return resolveAccessControlPlaneSnapshot({
      correlationId,
      organizationId: null,
      customerId: null,
      userId: null,
      role: null,
      membershipValid: false,
      subscriptionStatus: "unknown",
      licenseServiceStatus: "unknown",
      activeModuleKeys: new Set(),
    });
  }

  try {
    const [{ data: contextData }, licenseResult] = await Promise.all([
      supabase.rpc("get_app_organization_context"),
      supabase.rpc("get_customer_license_center"),
    ]);

    const context = parseAppOrganizationContext(contextData);
    const membershipValid = context.state === "ready";
    const license = parseCustomerLicenseCenter(licenseResult.data);
    const licenseServiceStatus = mapLicenseStatus(license.license_status);
    const subscriptionStatus = mapSubscriptionStatus(
      typeof license.subscription?.status === "string"
        ? license.subscription.status
        : context.license_status
    );

    const activeModuleKeys = new Set<string>();
    const tenantId = context.customer_id ?? context.organization_id;
    if (tenantId) {
      try {
        const [websiteKompis, kompisBedrift] = await Promise.all([
          supabase.rpc("is_tenant_module_enabled", {
            p_tenant_id: tenantId,
            p_module_key: WEBSITE_KOMPIS_MODULE_KEY,
          }),
          supabase.rpc("is_tenant_module_enabled", {
            p_tenant_id: tenantId,
            p_module_key: KOMPIS_BEDRIFT_MODULE_KEY,
          }),
        ]);
        applyTenantModuleLookup(activeModuleKeys, WEBSITE_KOMPIS_MODULE_KEY, websiteKompis);
        applyTenantModuleLookup(activeModuleKeys, KOMPIS_BEDRIFT_MODULE_KEY, kompisBedrift);
      } catch {
        // Leave empty → Web and Bedrift fail closed.
      }
    }

    return resolveAccessControlPlaneSnapshot({
      correlationId,
      organizationId: context.organization_id ?? context.company_id,
      customerId: context.customer_id,
      userId: user.id,
      role: context.organization_role ?? context.user_role,
      membershipValid,
      subscriptionStatus,
      licenseServiceStatus,
      activeModuleKeys,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 160) : "access_plane_load_failed";
    console.error("[access-control-plane]", correlationId, message);
    return resolveAccessControlPlaneSnapshot({
      correlationId,
      organizationId: null,
      customerId: null,
      userId: user.id,
      role: null,
      membershipValid: false,
      subscriptionStatus: "unknown",
      licenseServiceStatus: "unknown",
      activeModuleKeys: new Set(),
    });
  }
}
