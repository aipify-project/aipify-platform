import type { WorkspaceDashboardLabels } from "./labels";

type ModuleTitleLabels = Pick<
  WorkspaceDashboardLabels,
  | "moduleKompisWeb"
  | "moduleKompisBedrift"
  | "moduleSalesPartner"
  | "moduleGrowthPartners"
  | "notAvailable"
>;

/** APP dashboard module cards use family product names. Unknown keys stay unavailable. */
export function workspaceDashboardModuleTitle(
  moduleKey: string,
  labels: ModuleTitleLabels,
): string {
  const key = moduleKey.trim().toLowerCase();
  if (!key) return labels.notAvailable;
  if (key === "website_kompis" || key === "kompis_web" || key.startsWith("kompis_web_")) {
    return labels.moduleKompisWeb;
  }
  if (key === "kompis_bedrift" || key.startsWith("kompis_bedrift_")) {
    return labels.moduleKompisBedrift;
  }
  if (key === "sales_partner" || key.startsWith("sales_partner_")) {
    return labels.moduleSalesPartner;
  }
  if (key === "growth_partners") return labels.moduleGrowthPartners;
  return labels.notAvailable;
}
