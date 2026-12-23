/**
 * Sales Partner admin grant E2E — prepare seal only.
 * Org target previously cleaned; reseed requires named fixture YES first.
 * No grant execution / SQL writes from this module.
 * Feature owner: PLATFORM ADMIN. Agent 4 owns merchant writers; Agent 2 UX.
 */

import {
  ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED,
  buildAdminCommercialProvisionPlan,
} from "./admin-commercial-provisioning";
import { SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS } from "@/lib/sales-partner-commercial-product/constants";

export const SP_ADMIN_GRANT_E2E_V13 = {
  kind: "prepare_only" as const,
  executeEnabled: ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED,
  environment: "Staging auedugihkduoaikfusqe" as const,
  organizationId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101" as const,
  productKey: "sales_partner_commercial" as const,
  licenseType: "admin_manual" as const,
  capacity: 10 as const,
  reason: "staging sales partner admin grant e2e v6" as const,
  idempotencyKey: "sp-admin-grant-e2e-v6-0101" as const,
  /** Product requirement hint (Starter) — catalog price still Core-authoritative. */
  starterRequirement: SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS.starter,
  isolation: {
    noCrossTenantGrant: true,
    noAipifyGrowthPartnerCspMix: true,
    cleanupExactSyntheticOnly: true,
  },
  dependsOnFixtureYes: "YES_STAGING_DESIGN_PACK_CROSS_TENANT_INSTALL_FIXTURE_V1" as const,
  fixtureFile:
    "docs/sql-candidates/20261130_staging_design_pack_cross_tenant_install_fixture_v1.sql" as const,
  fixtureSha256:
    "950fa38dce34d5eaf22885f35a3326f6dea02531856758310228ff7517944ba4" as const,
  openYesTokens: [
    "YES_STAGING_DESIGN_PACK_CROSS_TENANT_INSTALL_FIXTURE_V1",
    "YES_STAGING_ADMIN_COMMERCIAL_LICENSE_GRANT_E2E_V1",
    "YES_STAGING_ADMIN_COMMERCIAL_PROVISION_EXECUTE_V1",
  ] as const,
} as const;

/** Dry-run prepare plan for exact V13 SP grant parameters. */
export function prepareSalesPartnerAdminGrantE2eV13() {
  const plan = buildAdminCommercialProvisionPlan({
    organizationId: SP_ADMIN_GRANT_E2E_V13.organizationId,
    productKey: SP_ADMIN_GRANT_E2E_V13.productKey,
    licenseType: SP_ADMIN_GRANT_E2E_V13.licenseType,
    capacity: SP_ADMIN_GRANT_E2E_V13.capacity,
    expiresAtIso: null,
    lifetime: true,
    reason: SP_ADMIN_GRANT_E2E_V13.reason,
    idempotencyKey: SP_ADMIN_GRANT_E2E_V13.idempotencyKey,
    confirmation: true,
  });
  if ("ok" in plan && plan.ok === false) {
    throw new Error(plan.error);
  }
  return plan;
}
