import { createClient } from "@/lib/supabase/server";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { KOMPIS_BEDRIFT_MODULE_KEY } from "@/lib/core/access-control-plane/tenant-module-lookup";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { presentCommercialEntitlement } from "@/lib/sales-partner-commercial-product/commercial-entitlement-presentation";
import { loadWebsiteKompisLicenseQuotaRead } from "@/lib/website-kompis-plans/load-license-quota-read";
import type { KompisProductAccessRead, WorkspaceLicenseRead } from "./portfolio-presentation";

export type SubscriptionProductReads = {
  license: WorkspaceLicenseRead;
  access: KompisProductAccessRead;
};

/**
 * Existing customer reads only. Organization id comes from Core, never from the client.
 */
export async function loadSubscriptionProductReads(): Promise<SubscriptionProductReads> {
  const license: WorkspaceLicenseRead = { planName: null, licenseStatus: null };
  const access: KompisProductAccessRead = {
    webKind: "unavailable",
    webPlan: null,
    bedrift: "unknown",
    salesPartnerCommercial: "unknown",
    salesPartnerCapacity: {
      used: null,
      max: null,
      state: "unknown",
      status: null,
      licenseLevelKey: null,
    },
  };

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const [orgResult, web] = await Promise.all([
      supabase.rpc("get_app_organization_context"),
      loadWebsiteKompisLicenseQuotaRead(),
    ]);
    access.webKind = web.kind;
    access.webPlan = web.kind === "known_plan" ? web.plan : null;
    if (orgResult.error) return { license, access };
    const context = parseAppOrganizationContext(orgResult.data);
    license.planName = context.plan_name;
    license.licenseStatus = context.license_status;

    // tenant_modules + is_tenant_module_enabled are keyed by the APP customer
    // tenant id. Admin grants write organization_id; organizations.id references
    // customers.id so these are the same UUID when provisioned correctly.
    // Prefer organization_id (grant plane) then customer_id (auth plane).
    const moduleTenantId = context.organization_id ?? context.customer_id;
    if (!moduleTenantId) return { license, access };

    if (moduleTenantId) {
      const moduleResult = await supabase.rpc("is_tenant_module_enabled", {
        p_tenant_id: moduleTenantId,
        p_module_key: KOMPIS_BEDRIFT_MODULE_KEY,
      });
      if (moduleResult.error || typeof moduleResult.data !== "boolean") {
        access.bedrift = "unknown";
      } else {
        access.bedrift = moduleResult.data ? "licensed" : "not_licensed";
      }
    }

    // Paid Sales Partner license is keyed by owner_tenant_id = organization_id.
    // Prefer organization_id; fall back to customer_id only when org is absent.
    const commercialOwnerId = context.organization_id ?? context.customer_id;
    if (user?.id && commercialOwnerId) {
      const commercial = await readTenantCommercialLicenseForOwner(commercialOwnerId);
      const presented = presentCommercialEntitlement(commercial);
      access.salesPartnerCommercial = presented.ownership;
      access.salesPartnerCapacity = presented.capacity;
    } else if (!user?.id) {
      access.salesPartnerCommercial = "not_licensed";
    }
  } catch {
    return { license, access };
  }

  return { license, access };
}
