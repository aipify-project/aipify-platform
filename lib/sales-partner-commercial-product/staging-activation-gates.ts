/**
 * Merchant Sales Partner writer/storage activation gates (Agent 4).
 * Fail-closed by default. Does not gate Growth Partners / CSP surfaces.
 *
 * Staging: AIPIFY_CORE_ENV=staging + AIPIFY_STAGING_MERCHANT_GATES=1 + named flag=true
 * Production: AIPIFY_CORE_ENV=production + AIPIFY_PRODUCTION_MERCHANT_GATES=1 + named flag=true
 * Staging master must never enable Production. Production master must never enable Staging.
 */

export type MerchantStagingGateName =
  | "RECRUITMENT_LANDING_WRITES_ACTIVATED"
  | "RECRUITMENT_LANDING_PUBLISH_ACTIVATED"
  | "MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED"
  | "PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED"
  | "MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED"
  | "SELLER_APPLICATION_WRITES_ACTIVATED"
  | "PUBLIC_RECRUITMENT_APPLY_ACTIVATED"
  | "SELLER_SEAT_ACTIVATION_ACTIVATED"
  | "MERCHANT_SALES_LINK_WRITES_ACTIVATED"
  | "MERCHANT_MATERIALS_WRITES_ACTIVATED"
  | "SHARED_MARKETING_WRITES_ACTIVATED"
  | "SHARED_MARKETING_PUBLISH_ACTIVATED"
  | "SHARED_MARKETING_STORAGE_ACTIVATED"
  | "SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED"
  | "SELLER_COMMISSION_TERMS_WRITES_ACTIVATED";

export const MERCHANT_STAGING_GATE_META: Record<
  MerchantStagingGateName,
  { file: string; envKey: string; yesToken: string; compileTimeDefault: false }
> = {
  RECRUITMENT_LANDING_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/recruitment-landing.ts",
    envKey: "RECRUITMENT_LANDING_WRITES_ACTIVATED",
    yesToken: "YES_V5_STAGING_Y4_RECRUITMENT_DRAFT_FLAG",
    compileTimeDefault: false,
  },
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/recruitment-landing.ts",
    envKey: "RECRUITMENT_LANDING_PUBLISH_ACTIVATED",
    yesToken: "YES_V5_STAGING_Y5_RECRUITMENT_PUBLISH_FLAG",
    compileTimeDefault: false,
  },
  MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/commission-rules.ts",
    envKey: "MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED",
    yesToken: "YES_V5_STAGING_Y6_COMMISSION_RULE_FLAG",
    compileTimeDefault: false,
  },
  PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/product-commission-register.ts",
    envKey: "PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED",
    yesToken: "YES_STAGING_PRODUCT_COMMISSION_REGISTER_FLAG",
    compileTimeDefault: false,
  },
  MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/merchant-product-variants.ts",
    envKey: "MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED",
    yesToken: "YES_SP_MERCHANT_PRODUCT_VARIANTS_JSON_STAGING",
    compileTimeDefault: false,
  },
  SELLER_APPLICATION_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/seller-membership-list.ts",
    envKey: "SELLER_APPLICATION_WRITES_ACTIVATED",
    yesToken: "YES_V9_STAGING_SELLER_APPLICATION_FLAG",
    compileTimeDefault: false,
  },
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/public-recruitment-core.ts",
    envKey: "PUBLIC_RECRUITMENT_APPLY_ACTIVATED",
    yesToken: "YES_AGENT2_STAGING_PUBLIC_RECRUITMENT_APPLY_FLAG",
    compileTimeDefault: false,
  },
  SELLER_SEAT_ACTIVATION_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/seller-membership-list.ts",
    envKey: "SELLER_SEAT_ACTIVATION_ACTIVATED",
    yesToken: "YES_V9_STAGING_SELLER_SEAT_FLAG",
    compileTimeDefault: false,
  },
  MERCHANT_SALES_LINK_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/merchant-sales-links.ts",
    envKey: "MERCHANT_SALES_LINK_WRITES_ACTIVATED",
    yesToken: "YES_V9_STAGING_SALES_LINK_FLAG",
    compileTimeDefault: false,
  },
  MERCHANT_MATERIALS_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/merchant-materials-gate.ts",
    envKey: "MERCHANT_MATERIALS_WRITES_ACTIVATED",
    yesToken: "YES_V9_STAGING_MATERIALS_FLAG",
    compileTimeDefault: false,
  },
  SHARED_MARKETING_WRITES_ACTIVATED: {
    file: "lib/shared-marketing/channel-formats.ts",
    envKey: "SHARED_MARKETING_WRITES_ACTIVATED",
    yesToken: "YES_V9_STAGING_SHARED_MARKETING_WRITES_FLAG",
    compileTimeDefault: false,
  },
  SHARED_MARKETING_PUBLISH_ACTIVATED: {
    file: "lib/shared-marketing/channel-formats.ts",
    envKey: "SHARED_MARKETING_PUBLISH_ACTIVATED",
    yesToken: "YES_V9_STAGING_SHARED_MARKETING_PUBLISH_FLAG",
    compileTimeDefault: false,
  },
  SHARED_MARKETING_STORAGE_ACTIVATED: {
    file: "lib/shared-marketing/channel-formats.ts",
    envKey: "SHARED_MARKETING_STORAGE_ACTIVATED",
    yesToken: "YES_V9_STAGING_SHARED_MARKETING_STORAGE_FLAG",
    compileTimeDefault: false,
  },
  SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED: {
    file: "lib/shared-marketing/private-storage-contract.ts",
    envKey: "SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED",
    yesToken: "YES_V10_STAGING_SALES_PARTNER_PRIVATE_STORAGE_FLAG",
    compileTimeDefault: false,
  },
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED: {
    file: "lib/sales-partner-commercial-product/seller-commission-terms.ts",
    envKey: "SELLER_COMMISSION_TERMS_WRITES_ACTIVATED",
    yesToken: "YES_STAGING_SELLER_COMMISSION_TERMS_WRITES_FLAG",
    compileTimeDefault: false,
  },
};

/** Production master switch — never set AIPIFY_STAGING_MERCHANT_GATES on Production. */
export const AIPIFY_PRODUCTION_MERCHANT_GATES_ENV = "AIPIFY_PRODUCTION_MERCHANT_GATES";

/**
 * Resolve a merchant writer / private-storage gate.
 * Compile-time true only after explicit code YES.
 * Per-function Production activation requires master + named flag (no auto-enable).
 * Tenant / role / license enforcement remains in Core RPCs — gates only open APP writers.
 */
export function resolveMerchantStagingGate(
  name: MerchantStagingGateName,
  compileTimeDefault: boolean,
): boolean {
  if (compileTimeDefault === true) return true;

  const aipify = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  const envKey = MERCHANT_STAGING_GATE_META[name].envKey;
  const namedOn = process.env[envKey] === "true";

  if (aipify === "production") {
    // Staging master must never unlock Production.
    if (process.env.AIPIFY_STAGING_MERCHANT_GATES === "1" && process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] !== "1") {
      return false;
    }
    if (process.env[AIPIFY_PRODUCTION_MERCHANT_GATES_ENV] !== "1") return false;
    return namedOn;
  }

  if (aipify === "staging") {
    if (process.env.AIPIFY_STAGING_MERCHANT_GATES !== "1") return false;
    return namedOn;
  }

  return false;
}
