/**
 * Branding Core gate — writers stay fail-closed until owner YES + apply.
 */

import {
  SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SHA256,
  SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SQL_PATH,
  SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH,
  SALES_PARTNER_BRANDING_V1_EXECUTABLE_SHA256,
  SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
} from "./constants";

/** Blocked V1 executable — do not apply. */
export const SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256 =
  SALES_PARTNER_BRANDING_V1_EXECUTABLE_SHA256;

/** Applied Production foundation (gate false) under YES_AGENT4_V16_PRODUCTION_BRANDING_FOUNDATION. */
export const SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_APPLIED_SHA256 =
  SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SHA256;

export function isSalesPartnerBrandingWritesActivated(): boolean {
  return Boolean(SALES_PARTNER_BRANDING_WRITES_ACTIVATED);
}

export type SalesPartnerBrandingCoreStatus = {
  writesActivated: boolean;
  sqlCandidatePath: typeof SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH;
  sqlCandidateSha256: string;
  productionFoundationPath: typeof SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SQL_PATH;
  productionFoundationSha256: typeof SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SHA256;
  reason: "branding_writer_not_activated" | "branding_writer_activated";
  readPath: "defaults_only" | "core_rpc";
  writePath: "blocked" | "core_rpc";
};

export function salesPartnerBrandingCoreStatus(): SalesPartnerBrandingCoreStatus {
  const activated = isSalesPartnerBrandingWritesActivated();
  return {
    writesActivated: activated,
    sqlCandidatePath: SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH,
    sqlCandidateSha256: SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256,
    productionFoundationPath: SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SQL_PATH,
    productionFoundationSha256: SALES_PARTNER_BRANDING_PRODUCTION_FOUNDATION_SHA256,
    reason: activated ? "branding_writer_activated" : "branding_writer_not_activated",
    /** Reads may use Core when foundation RPCs exist; writes stay app-gated. */
    readPath: "core_rpc",
    writePath: activated ? "core_rpc" : "blocked",
  };
}

export type BrandingApiFailClosedBody = {
  ok: false;
  error: "branding_writer_not_activated";
  status: SalesPartnerBrandingCoreStatus;
};

export function brandingApiFailClosedBody(): BrandingApiFailClosedBody {
  return {
    ok: false,
    error: "branding_writer_not_activated",
    status: salesPartnerBrandingCoreStatus(),
  };
}
