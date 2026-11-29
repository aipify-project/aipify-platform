/**
 * Branding Core gate — writers stay fail-closed until owner YES + apply.
 */

import {
  SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH,
  SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
} from "./constants";

/** SHA-256 of docs/platform/sql-candidates/sales_partner_program_branding_v1.sql */
export const SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256 =
  "09bfc1693ae87083eefe4016ea5fd75d965bf089cb4eedd72f4597c5d5975c83" as const;

export function isSalesPartnerBrandingWritesActivated(): boolean {
  return SALES_PARTNER_BRANDING_WRITES_ACTIVATED === true;
}

export type SalesPartnerBrandingCoreStatus = {
  writesActivated: false;
  sqlCandidatePath: typeof SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH;
  sqlCandidateSha256: typeof SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256;
  reason: "branding_writer_not_activated";
  environment: "fail_closed";
};

export function salesPartnerBrandingCoreStatus(): SalesPartnerBrandingCoreStatus {
  return {
    writesActivated: false,
    sqlCandidatePath: SALES_PARTNER_BRANDING_SQL_CANDIDATE_PATH,
    sqlCandidateSha256: SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256,
    reason: "branding_writer_not_activated",
    environment: "fail_closed",
  };
}
