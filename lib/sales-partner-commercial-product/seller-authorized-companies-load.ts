/**
 * Load seller authorized merchant companies for Seller Panel company nav.
 * Feature owner: CUSTOMER APP (Agent 1 Core contract + thin loader).
 * Never invents companies. Never auto-enrolls Aipify.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SellerAuthorizedCompany } from "./seller-company-nav";

type CoreCompanyRow = {
  company_id?: unknown;
  display_name?: unknown;
  logo_url?: unknown;
  referral_token?: unknown;
  referral_channel?: unknown;
  program_id?: unknown;
  membership_id?: unknown;
};

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function mapSellerAuthorizedCompaniesPayload(
  payload: unknown,
): SellerAuthorizedCompany[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as { ok?: unknown; companies?: unknown };
  if (root.ok === false) return [];
  if (!Array.isArray(root.companies)) return [];

  const out: SellerAuthorizedCompany[] = [];
  for (const row of root.companies) {
    if (!row || typeof row !== "object") continue;
    const r = row as CoreCompanyRow;
    const companyId = asTrimmedString(r.company_id);
    if (!companyId) continue;
    out.push({
      companyId,
      displayName: asTrimmedString(r.display_name) ?? companyId,
      logoUrl: asTrimmedString(r.logo_url),
      referralToken: asTrimmedString(r.referral_token),
      referralChannel: asTrimmedString(r.referral_channel),
      programId: asTrimmedString(r.program_id),
      membershipId: asTrimmedString(r.membership_id),
    });
  }
  return out;
}

/**
 * Merchant seller company scope.
 * One authorized company is unambiguous. Multiple companies require the
 * currently selected organization. Never pick the first company as fallback.
 */
export function resolveMerchantSellerCompanyId(
  companies: Array<{ companyId: string }>,
  selectedCompanyId: string | null | undefined,
): string | null {
  if (companies.length === 0) return null;
  const selected = typeof selectedCompanyId === "string" ? selectedCompanyId.trim() : "";
  if (selected && companies.some((company) => company.companyId === selected)) {
    return selected;
  }
  if (companies.length === 1) return companies[0]?.companyId ?? null;
  return null;
}

/**
 * Fail-closed loader. Missing RPC / errors → empty authorized list.
 * Does not invent companies or referral tokens.
 */
export async function loadSellerAuthorizedCompaniesForPanel(input: {
  supabase: SupabaseClient;
}): Promise<SellerAuthorizedCompany[]> {
  try {
    const { data, error } = await input.supabase.rpc("list_seller_authorized_companies");
    if (error) return [];
    return mapSellerAuthorizedCompaniesPayload(data);
  } catch {
    return [];
  }
}
