/**
 * Staging-only merchant writer gate helpers (Agent 4 V6).
 * Compile-time defaults remain false. After owner YES, Staging may set
 * AIPIFY_STAGING_MERCHANT_GATES=1 plus the named env flag = "true".
 * Production / Vercel production is always forced false — never silent enable.
 */

export type MerchantStagingGateName =
  | "RECRUITMENT_LANDING_WRITES_ACTIVATED"
  | "RECRUITMENT_LANDING_PUBLISH_ACTIVATED"
  | "MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED";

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
};

/**
 * Resolve a merchant writer gate.
 * Compile-time true only after explicit code YES (not this pack).
 * Staging env override requires AIPIFY_CORE_ENV=staging + AIPIFY_STAGING_MERCHANT_GATES=1
 * + named flag "true". Production Core env never honors Staging override.
 */
export function resolveMerchantStagingGate(
  name: MerchantStagingGateName,
  compileTimeDefault: boolean,
): boolean {
  const aipify = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (aipify === "production") return false;
  if (compileTimeDefault === true) return true;
  if (aipify !== "staging") return false;
  if (process.env.AIPIFY_STAGING_MERCHANT_GATES !== "1") return false;
  const envKey = MERCHANT_STAGING_GATE_META[name].envKey;
  return process.env[envKey] === "true";
}
