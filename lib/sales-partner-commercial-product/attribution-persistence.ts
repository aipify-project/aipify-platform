/**
 * Sales Partner Product of Aipify attribution persistence gate.
 * Fail-closed until separate owner YES + SQL apply.
 */

import {
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_PATH,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256,
} from "./constants";

export function isSalesPartnerProductOfAipifyAttributionPersistenceActivated(): boolean {
  return Boolean(SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED);
}

export type SalesPartnerAttributionPersistenceStatus = {
  activated: boolean;
  sqlCandidatePath: typeof SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_PATH;
  sqlCandidateSha256: typeof SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256;
  reason: "attribution_persistence_not_activated" | "attribution_persistence_activated";
  writePath: "blocked" | "core_rpc";
};

export function salesPartnerAttributionPersistenceStatus(): SalesPartnerAttributionPersistenceStatus {
  const activated = isSalesPartnerProductOfAipifyAttributionPersistenceActivated();
  return {
    activated,
    sqlCandidatePath: SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_PATH,
    sqlCandidateSha256: SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_SQL_CANDIDATE_SHA256,
    reason: activated
      ? "attribution_persistence_activated"
      : "attribution_persistence_not_activated",
    writePath: activated ? "core_rpc" : "blocked",
  };
}
