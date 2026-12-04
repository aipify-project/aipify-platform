import { resolveMerchantStagingGate } from "./staging-activation-gates";

/** Compile-time fail-closed; Staging may enable only after V9 materials YES. */
const MERCHANT_MATERIALS_WRITES_COMPILE = false;

export const MERCHANT_MATERIALS_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "MERCHANT_MATERIALS_WRITES_ACTIVATED",
  MERCHANT_MATERIALS_WRITES_COMPILE,
);

export const MERCHANT_OPERATIONAL_WRITERS_SQL_CANDIDATE =
  "supabase/migrations/candidates/20261204180000_sales_partner_merchant_operational_writers_v1.sql" as const;
