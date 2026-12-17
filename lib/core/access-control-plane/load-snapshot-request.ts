import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { parseCustomerLicenseCenter } from "@/lib/license/types";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import { getRequestAuthenticatedUser } from "@/lib/tenant/request-auth-user";
import { createAccessCorrelationId } from "./correlation";
import { resolveAccessControlPlaneSnapshot } from "./resolve-snapshot";
import { getRequestTenantModuleEnabled } from "./request-module-enabled";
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
 * One access-plane snapshot per APP request.
 * Shares org context, session user, and module entitlement flights with layout/menu.
 */
export const loadRequestAccessControlPlaneSnapshot = cache(
  async (): Promise<AccessControlPlaneSnapshot> => {
    const correlationId = createAccessCorrelationId();
    const user = await getRequestAuthenticatedUser();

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
      const supabase = await createClient();
      const [{ context }, licenseResult] = await Promise.all([
        getRequestAppOrganizationContext(),
        supabase.rpc("get_customer_license_center"),
      ]);

      const membershipValid = context.state === "ready";
      const license = parseCustomerLicenseCenter(licenseResult.data);
      const licenseServiceStatus = mapLicenseStatus(license.license_status);
      const subscriptionStatus = mapSubscriptionStatus(
        typeof license.subscription?.status === "string"
          ? license.subscription.status
          : context.license_status,
      );

      const activeModuleKeys = new Set<string>();
      const tenantId = context.customer_id ?? context.organization_id;
      if (tenantId) {
        try {
          const [websiteKompis, kompisBedrift] = await Promise.all([
            getRequestTenantModuleEnabled(tenantId, WEBSITE_KOMPIS_MODULE_KEY),
            getRequestTenantModuleEnabled(tenantId, KOMPIS_BEDRIFT_MODULE_KEY),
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
      const message =
        error instanceof Error ? error.message.slice(0, 160) : "access_plane_load_failed";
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
  },
);
