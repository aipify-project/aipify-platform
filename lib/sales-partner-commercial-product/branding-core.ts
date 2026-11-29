/**
 * Branding Core gate — writers stay fail-closed until owner YES + apply.
 */

import {
  SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH,
  SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
} from "./constants";

/** SHA256 of docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql */
export const SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256 =
  "87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc";

export function isSalesPartnerBrandingWritesActivated(): boolean {
  return Boolean(SALES_PARTNER_BRANDING_WRITES_ACTIVATED);
}

export type SalesPartnerBrandingCoreStatus = {
  writesActivated: boolean;
  sqlCandidatePath: typeof SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH;
  sqlCandidateSha256: string;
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
    reason: activated ? "branding_writer_activated" : "branding_writer_not_activated",
    readPath: activated ? "core_rpc" : "defaults_only",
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
