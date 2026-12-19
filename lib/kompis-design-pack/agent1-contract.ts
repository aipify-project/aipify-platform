/**
 * Agent 1 coordination — Design Pack commerce / license (Agent 2 does not own checkout).
 * Owner policy YES fulfilled for price + per-site scope; Stripe create still gated.
 */

import {
  DESIGN_PACK_OWNER_APPROVED_COMMERCIAL,
  DESIGN_PACK_PRODUCT,
  DESIGN_PACK_PRODUCT_KEY,
} from "./product";
import { KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY } from "./themes";

/** Exact handoff for Agent 1 after owner price + site-scope YES. */
export const DESIGN_PACK_AGENT1_CONTRACT = {
  productKey: DESIGN_PACK_PRODUCT_KEY,
  capabilityKey: KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY,
  surfaces: DESIGN_PACK_PRODUCT.products,
  catalogCategory: DESIGN_PACK_PRODUCT.catalogCategory,
  learnMoreHref: DESIGN_PACK_PRODUCT.learnMoreHref,
  manageHref: DESIGN_PACK_PRODUCT.manageHref,
  purchaseCtaAllowed: DESIGN_PACK_PRODUCT.purchaseCtaAllowed,
  priceHardcoded: false,
  ownerApproved: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL,
  siteScope: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.siteScope,
  requiredFromAgent1: [
    "Catalog product row design_pack published in Product Center channel",
    "One-time NOK variant 49900 minor ex VAT after YES_DESIGN_PACK_STRIPE_BIND",
    "Stripe Price (one_time) bind — Agent 1 only; Agent 2 never creates",
    "Checkout metadata includes installation_id / website scope",
    "Verified payment → idempotent entitlement on that installation_id only",
    "Entitlement DTO: entitledInstallIds[] for design_pack (not org-wide unlock)",
    "loadSubscriptionProductReads / APP catalog marks per-site entitlementActive",
    "Invoice + receipt visible in APP billing history for the paid event",
    "purchaseCtaAllowed remains false until YES_DESIGN_PACK_CHECKOUT_LIVE",
    "Depends on active kompis_web / website_kompis entitlement",
  ],
  forbiddenFromAgent2: [
    "Stripe price create",
    "Hardcoded 499 NOK / 49900 (or legacy 249) in customer UI price surfaces",
    "Manual license activation / Production entitlement writes",
    "Checkout CTA while purchaseCtaAllowed=false",
    "Org-wide premium unlock from product key alone",
    "Financial charge / test charge without YES_DESIGN_PACK_FINANCIAL_TEST",
  ],
  openYesIds: {
    appearancePerSiteSql: "YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL",
    siteScopedEntitlementWriter: "YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1",
    orgContextSubscriptionsSafe:
      "YES_STAGING_GET_APP_ORGANIZATION_CONTEXT_SUBSCRIPTIONS_SAFE_V1",
    appearanceOrgContextFixture: "YES_STAGING_DESIGN_PACK_APPEARANCE_ORG_CONTEXT_FIXTURE_V1",
    themeCoreSql: "YES_STAGING_DESIGN_PACK_THEME_CORE_V1_SQL",
    themeCoreRpcs: "YES_STAGING_DESIGN_PACK_THEME_CORE_V1_RPCS",
    publicChainThemeRuntime: "YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1",
    stripeBind: "YES_DESIGN_PACK_STRIPE_BIND",
    checkoutLive: "YES_DESIGN_PACK_CHECKOUT_LIVE",
    adminTestGrant: "YES_DESIGN_PACK_ADMIN_TEST_GRANT",
    financialTest: "YES_DESIGN_PACK_FINANCIAL_TEST",
  },
  themeCoreContractPath: "lib/kompis-design-pack/theme-core-contract-v1.ts" as const,
  themeCoreSqlCandidatePath:
    "docs/platform/sql-candidates/website_kompis_appearance_theme_core_v1.sql" as const,
  themeCoreRpcsCandidatePath:
    "docs/platform/sql-candidates/website_kompis_appearance_theme_core_v1_rpcs.sql" as const,
  orgContextSubscriptionsSafePath:
    "docs/platform/sql-candidates/get_app_organization_context_subscriptions_safe_staging_v1.sql" as const,
  productValueGap:
    "Premium Design Studio tiles currently collapse to accent_token only until theme_core_v1 ships end-to-end" as const,
  siteEntitlementCandidatePath:
    "docs/platform/sql-candidates/admin_provision_design_pack_site_entitlement_v1.sql" as const,
  siteEntitlementGrantsPath:
    "docs/platform/sql-candidates/admin_provision_design_pack_site_entitlement_grants_v1.sql" as const,
  /** Next gated Staging YES — appearance + site writer before Stripe. */
  openYesId: "YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1" as const,
  fulfilledOwnerYesIds: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.openYesFulfilled,
  /** Appearance draft/publish must become per-install before public bind. */
  appearancePersistenceGap: {
    currentDraftScope: "organization_workspace_settings",
    requiredScope: "per_installation",
    openYesId: "YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL",
    candidatePath:
      "docs/platform/sql-candidates/website_kompis_appearance_per_site_v1.sql",
  },
  addonContractPath: "lib/app-commerce/design-pack-addon-contract.ts",
  agent3ContractPath: "lib/kompis-design-pack/agent3-email-contract.ts",
} as const;
