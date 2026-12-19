import "server-only";

import { createClient } from "@/lib/supabase/server";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { parseEstablishmentCountryMetadata } from "./metadata";
import { companyGuidanceCoverage, type CompanyGuidanceCoverage } from "./sources";

export type CompanyGuidanceState = {
  establishmentCountry: string | null;
  hasRegisteredCompany: boolean;
  legalCompanyCountry: string | null;
  coverage: CompanyGuidanceCoverage;
};

export async function loadCompanyGuidanceState(): Promise<CompanyGuidanceState | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const establishmentCountry = parseEstablishmentCountryMetadata(user.user_metadata);
  const { data } = await supabase.rpc("get_app_organization_context");
  const context = parseAppOrganizationContext(data);
  const hasRegisteredCompany = context.state === "ready";
  const legalCompanyCountry = null;

  return {
    establishmentCountry,
    hasRegisteredCompany,
    legalCompanyCountry,
    coverage: companyGuidanceCoverage(establishmentCountry),
  };
}
