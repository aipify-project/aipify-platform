/**
 * Merchant Sales Partner Core writer contracts (Agent 4).
 * APP flags stay false until owner YES; routes call these RPCs only when activated.
 */

export const MERCHANT_WRITER_RPC_CANDIDATE_PATH =
  "supabase/migrations/candidates/20261130200000_sales_partner_merchant_writer_rpcs_v1.sql" as const;

export const SHARED_MARKETING_SCHEMA_CANDIDATE_PATH =
  "supabase/migrations/candidates/20261130210000_shared_marketing_channels_core_v1.sql" as const;

export const MERCHANT_OPERATIONAL_SCHEMA_CANDIDATE_PATH =
  "supabase/migrations/candidates/20261130150000_sales_partner_merchant_operational_core_v1.sql" as const;

export type RecruitmentLandingCoreRow = {
  id?: string;
  slug?: string | null;
  status?: string;
  company_display_name?: string;
  program_display_name?: string;
  headline?: string;
  intro?: string;
  benefits_text?: string;
  support_contact?: string | null;
  destination_website_url?: string | null;
  terms_url?: string | null;
  privacy_url?: string | null;
  logo_path?: string | null;
  locale_versions?: Record<string, unknown> | null;
  public_path?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
};

export type MerchantCommissionRuleCoreRow = {
  id?: string;
  mode?: string;
  fixed_amount_minor?: number | null;
  currency?: string | null;
  percent_basis_points?: number | null;
  approval_delay_days?: number | null;
  effective_from?: string;
};

/** Map major units → minor for Core (2 decimal currencies). */
export function majorToMinor(major: number): number {
  return Math.round(major * 100);
}

/** Map percent 0–100 → basis points. */
export function percentToBasisPoints(percent: number): number {
  return Math.round(percent * 100);
}
