/**
 * Sales Partner commercial product (tenant white-label SKU) — Agent 4 presentation layer.
 * Free CSP remains separate (aipify_certified_free). Checkout owned by Agent 1.
 */

import { SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION } from "@/lib/sales-partner-commercial-license";

export const SALES_PARTNER_COMMERCIAL_PRODUCT_KEY = "sales_partner_commercial" as const;

export const SALES_PARTNER_COMMERCIAL_PROGRAM_ID =
  SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION.tenantCommercialProgram.id;

/** Product-requirement license keys — display only when Core catalog publishes them. */
export const SALES_PARTNER_COMMERCIAL_LEVEL_KEYS = [
  "starter",
  "business",
  "professional",
  "enterprise",
  "custom",
] as const;

export type SalesPartnerCommercialLevelKey =
  (typeof SALES_PARTNER_COMMERCIAL_LEVEL_KEYS)[number];

/**
 * Expected capacity matrix for Platform seed (Agent 1 owns binding).
 * Never used as live price/seat truth in APP — catalog/Core wins.
 */
export const SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS: Record<
  Exclude<SalesPartnerCommercialLevelKey, "custom">,
  { maxActiveSellers: number; priceAmountMajorNokExVat: number }
> = {
  starter: { maxActiveSellers: 10, priceAmountMajorNokExVat: 499 },
  business: { maxActiveSellers: 50, priceAmountMajorNokExVat: 1499 },
  professional: { maxActiveSellers: 100, priceAmountMajorNokExVat: 2499 },
  enterprise: { maxActiveSellers: 250, priceAmountMajorNokExVat: 4999 },
};

export const SALES_PARTNER_COMMERCIAL_SALES_ROUTE = "/app/store/sales-partner" as const;
export const SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE =
  "/app/sales-partner/settings?tab=recruitment" as const;
export const SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE =
  "/app/sales-partner/settings?tab=communication" as const;

/** Email transport for tenant seller mail remains fail-closed (shared with CSP gate). */
export const SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED: boolean = false;

/** Staging send to owner-approved address — separate YES from Production send. */
export const SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED: boolean = false;

export const SALES_PARTNER_WHITE_LABEL_LOGO = {
  maxBytes: 2 * 1024 * 1024,
  /** No SVG/HTML — raster only for safe email/portal delivery. */
  allowedMime: ["image/png", "image/jpeg", "image/webp"] as const,
  maxWidthPx: 1200,
  maxHeightPx: 400,
} as const;

export const SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE =
  "/app/settings/sales-partner/onboarding" as const;

/**
 * Production APP branding writer — activated under YES_AGENT4_V17_PRODUCTION_BRANDING_APP_WRITER
 * after YES_AGENT4_V17_PRODUCTION_BRANDING_DB_GATE_ON (writes_enabled=true on Production).
 * Staging app writer remains a separate token; do not use this flag as Staging approval.
 */
export const SALES_PARTNER_BRANDING_WRITES_ACTIVATED: boolean = true;

export const SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH =
  "docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql" as const;

/** Vulnerable V1 executable. Do not apply. Kept so the blocked SHA stays pinned. */
export const SALES_PARTNER_BRANDING_V1_EXECUTABLE_SHA256 =
  "87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc" as const;

export const SALES_PARTNER_BRANDING_STAGING_REPAIR_SQL_PATH =
  "supabase/migrations/candidates/20261129153000_sales_partner_branding_write_gate_staging_repair_v1.sql" as const;

export const SALES_PARTNER_BRANDING_STAGING_REPAIR_SHA256 =
  "1d61fa49f5c7ff8b296f34382fb4859e430d384d76f5492e64345cb68932a866" as const;

export const SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SQL_PATH =
  "docs/platform/sql-candidates/sales_partner_program_branding_v2_production_foundation.sql" as const;

export const SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SHA256 =
  "f0f802f2354603cfb319f5b055b07c8bf754d937c909de5cbbc6a29681331624" as const;

export const SALES_PARTNER_BRANDING_PRODUCTION_DB_GATE_ON_SQL_PATH =
  "docs/platform/sql-candidates/sales_partner_branding_production_db_gate_on_v1.sql" as const;

export const SALES_PARTNER_BRANDING_PRODUCTION_DB_GATE_ON_SHA256 =
  "a4033854d6ceb99640ae9f56f65437b20f8e58b2d174a4adb40e879336c3cfd8" as const;

/** MCP ledger from YES_AGENT4_V17_PRODUCTION_BRANDING_DB_GATE_ON apply. */
export const SALES_PARTNER_BRANDING_PRODUCTION_DB_GATE_ON_LEDGER = "20261129182203" as const;

/**
 * Align branding write assert with license SoR (not tenant_modules alone).
 * Token: YES_AGENT4_V20_BRANDING_ASSERT_LICENSE_SOR — do not apply without exact YES.
 */
export const SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SQL_PATH =
  "docs/platform/sql-candidates/sales_partner_branding_assert_license_sor_v1.sql" as const;

export const SALES_PARTNER_BRANDING_ASSERT_LICENSE_SOR_SHA256 =
  "042c2cbbde4e9250adee2f938839854e8671118da8fc89be30f51e47534bac69" as const;

/**
 * Agent 1 V19 — materialize sales_partner_commercial tenant_modules from activation RPC.
 * Token: YES_AGENT1_V19_ACTIVATE_MODULE_PROJECTION
 */
export const SALES_PARTNER_ACTIVATE_MODULE_PROJECTION_SQL_PATH =
  "docs/platform/sql-candidates/sales_partner_activate_module_projection_v1.sql" as const;

export const SALES_PARTNER_ACTIVATE_MODULE_PROJECTION_SHA256 =
  "dd7d91776c11cc035ac052b8f6db12006cfb8430748f7cff298fdd86fedea3bf" as const;

/**
 * One-shot reconcile for existing paid tenants missing module projection.
 * Token: YES_AGENT1_V19_RECONCILE_MODULE_PROJECTION_EXISTING_PAID
 * Prerequisite: activate module projection helper applied.
 */
export const SALES_PARTNER_RECONCILE_MODULE_PROJECTION_SQL_PATH =
  "docs/platform/sql-candidates/sales_partner_reconcile_module_projection_existing_paid_v1.sql" as const;

export const SALES_PARTNER_RECONCILE_MODULE_PROJECTION_SHA256 =
  "93b41110b1b4d0f295a079cc36b45396d5fa2a219712482b6cee23a9a3d36cd3" as const;

export const STAGING_CUSTOMER_NUMBER_MIN_SQL_PATH =
  "supabase/migrations/candidates/20261129155000_staging_customer_number_format_min_v1.sql" as const;

export const STAGING_CUSTOMER_NUMBER_MIN_SHA256 =
  "fd98ec841b2b55bace034fdd00817834f2e866ee143522bd9ecde45d523f0d7c" as const;

/** Apply after customers identity columns. Not authorized by the branding repair YES. */
export const STAGING_CUSTOMERS_IDENTITY_MIN_SQL_PATH =
  "supabase/migrations/candidates/20261129156000_staging_customers_identity_columns_min_v1.sql" as const;

export const STAGING_CUSTOMERS_IDENTITY_MIN_SHA256 =
  "e91daef849378ac5014a786ab547f4d1f11b0e0aac8340b8426d20c08ec2c973" as const;

/** Apply after customers identity. Creates helpers only — no commercial license seed. */
export const STAGING_TENANT_MODULES_MIN_SQL_PATH =
  "supabase/migrations/candidates/20261129157000_staging_tenant_modules_license_helpers_min_v1.sql" as const;

export const STAGING_TENANT_MODULES_MIN_SHA256 =
  "8012f3bd1ad7b472e008347f681ebb0dcd13dcc5e928a6adbf142d1245d02603" as const;

/** Staging branding repair applied ledger (MCP) under YES_AGENT4_V14_STAGING_REPAIR_AND_CUSTOMER_NUMBER. */
export const SALES_PARTNER_BRANDING_STAGING_REPAIR_APPLIED_MCP_LEDGER = "20261129150918" as const;
export const SALES_PARTNER_BRANDING_STAGING_REPAIR_CANONICAL_LEDGER = "20261129153000" as const;

/** Verify-only after identity + customer_number + tenant_modules. Does not reapply V14 repair. */
export const STAGING_BRANDING_RPC_SECURITY_VERIFY_SQL_PATH =
  "supabase/migrations/candidates/20261129158000_sales_partner_branding_rpc_security_verify_v1.sql" as const;

export const STAGING_BRANDING_RPC_SECURITY_VERIFY_SHA256 =
  "7c2168bae14b0ef96d826d4bffa56f2a9c7f1f6f38b24cb96f7913ff04e7df3a" as const;

/** Product of Aipify attribution persistence — fail-closed until separate YES. */
export const SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED: boolean = false;

export const SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_PATH =
  "supabase/migrations/candidates/20261129180000_sales_partner_product_of_aipify_attribution_persistence_v1.sql" as const;

export const SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256 =
  "006f1c3fe524e5e00b365af5dc54330243eae4101cabcabe306ab9ebc3548fcc" as const;

/** Existing APP tenant isolation for GP signup — fail-closed until separate YES. */
export const GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SQL_PATH =
  "supabase/migrations/candidates/20261129191000_growth_partner_existing_app_tenant_isolation_v1.sql" as const;

export const GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_LEDGER = "20261129191000" as const;

export const GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SHA256 =
  "b75d68b5c98d409b0e59a18f772e8f8fac4e548d8ae152bcd3733adaa2404c37" as const;
