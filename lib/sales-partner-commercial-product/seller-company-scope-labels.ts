import type { SellerCompanyScopeLabels } from "@/components/app/sales-partner-commercial/SellerCompanyScopeBar";

export function buildSellerCompanyScopeLabels(
  tApp: (key: string) => string,
): SellerCompanyScopeLabels {
  const approved = "customerApp.salesPartnerCommercial.approvedSeller";
  return {
    companyLabel: tApp(`${approved}.campaignsOneCompany`),
    companyAll: tApp(`${approved}.campaignsFilterAll`),
    companyAipify: tApp(`${approved}.campaignsFilterAipify`),
    oneCompany: tApp(`${approved}.campaignsOneCompany`),
    search: tApp(`${approved}.campaignsFilterSearch`),
    noMatch: tApp(`${approved}.campaignsNoMatch`),
  };
}
