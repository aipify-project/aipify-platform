/**
 * SERVER-ONLY: company Academy issuer readiness from the authorized Core company profile.
 * Never invents identity, currency, or Aipify fallback branding.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { resolveAuthorizedCompanyIssuerIdentity } from "./company-issuer-identity";

export type CompanyIssuerMissingField =
  | "legalName"
  | "organizationNumber"
  | "country"
  | "logo"
  | "currency";

export type CompanyIssuerReadiness = {
  ready: boolean;
  legalNamePresent: boolean;
  organizationNumberPresent: boolean;
  countryPresent: boolean;
  logoPresent: boolean;
  currencyPresent: boolean;
  missing: CompanyIssuerMissingField[];
};

async function resolveCompanyAcademyCurrency(organizationId: string): Promise<string | null> {
  try {
    const admin = createServiceRoleClient();

    const { data: programs } = await admin
      .from("sales_partner_programs")
      .select("id")
      .eq("owner_tenant_id", organizationId)
      .eq("kind", "tenant_commercial");
    const programIds = (programs ?? []).map((row) => row.id).filter(Boolean);

    if (programIds.length > 0) {
      const { data: products } = await admin
        .from("sales_partner_merchant_products")
        .select("currency, program_id, archived_at, updated_at")
        .in("program_id", programIds)
        .is("archived_at", null)
        .order("updated_at", { ascending: false })
        .limit(20);
      const match = (products ?? []).find(
        (row) => typeof row.currency === "string" && /^[A-Z]{3}$/.test(row.currency),
      );
      if (match?.currency) return match.currency;
    }

    const { data: finance } = await admin
      .from("organization_finance_settings")
      .select("default_currency")
      .eq("organization_id", organizationId)
      .limit(1)
      .maybeSingle();

    const currency = typeof finance?.default_currency === "string" ? finance.default_currency.trim() : "";
    return /^[A-Z]{3}$/.test(currency) ? currency : null;
  } catch {
    return null;
  }
}

export async function resolveCompanyIssuerReadiness(
  organizationId: string,
): Promise<CompanyIssuerReadiness> {
  const identity = await resolveAuthorizedCompanyIssuerIdentity(organizationId);
  const currency = await resolveCompanyAcademyCurrency(organizationId);

  const legalNamePresent = Boolean(identity?.legalName);
  const organizationNumberPresent = Boolean(identity?.organizationNumber);
  const countryPresent = Boolean(identity?.country);
  const logoPresent = Boolean(identity?.logoUrl);
  const currencyPresent = Boolean(currency);

  const missing: CompanyIssuerMissingField[] = [];
  if (!legalNamePresent) missing.push("legalName");
  if (!organizationNumberPresent) missing.push("organizationNumber");
  if (!countryPresent) missing.push("country");
  if (!logoPresent) missing.push("logo");
  if (!currencyPresent) missing.push("currency");

  return {
    ready: missing.length === 0,
    legalNamePresent,
    organizationNumberPresent,
    countryPresent,
    logoPresent,
    currencyPresent,
    missing,
  };
}
