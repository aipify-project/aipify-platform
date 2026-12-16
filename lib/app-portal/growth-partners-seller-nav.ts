/**
 * Native APP Selgerpanel (Growth Partners / CSP personal seller) destinations.
 * Internal group id remains `growthPartners` — customer-facing label is Selgerpanel.
 * All hrefs are canonical `/app/sales-partner/*` (no `/partners` shell entry).
 */

import { SALES_PARTNER_APP_MODULE_BASE } from "@/lib/sales-partner-app-migration/phase-a-contract";

const BASE = SALES_PARTNER_APP_MODULE_BASE;

export type GrowthPartnersSellerNavItem = {
  id: string;
  href: string;
  labelKey: string;
};

/**
 * Personal certified-seller workspace — visible when growthPartnersAuthorized,
 * independent of paid Sales Partner commercial license.
 */
export const GROWTH_PARTNERS_SELLER_NAV: readonly GrowthPartnersSellerNavItem[] = [
  {
    id: "growthPartnersHome",
    href: BASE,
    labelKey: "customerApp.portalStructure.nav.growthPartnersHome",
  },
  {
    id: "growthPartnersProducts",
    href: `${BASE}/products`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersProducts",
  },
  {
    id: "growthPartnersLinks",
    href: `${BASE}/links`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersLinks",
  },
  {
    id: "growthPartnersSalesPage",
    href: `${BASE}/sales-page`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersSalesPage",
  },
  {
    id: "growthPartnersLeads",
    href: `${BASE}/leads`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersLeads",
  },
  {
    id: "growthPartnersCustomers",
    href: `${BASE}/customers`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersCustomers",
  },
  {
    id: "growthPartnersPipeline",
    href: `${BASE}/pipeline`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersPipeline",
  },
  {
    id: "growthPartnersCommissions",
    href: `${BASE}/commissions`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersCommissions",
  },
  {
    id: "growthPartnersAcademy",
    href: `${BASE}/academy`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersAcademy",
  },
  {
    id: "growthPartnersCertificates",
    href: `${BASE}/certificates`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersCertificates",
  },
  {
    id: "growthPartnersMarketing",
    href: `${BASE}/marketing`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersMarketing",
  },
  {
    id: "growthPartnersMaterials",
    href: `${BASE}/materials`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersMaterials",
  },
  {
    id: "growthPartnersEmailTemplates",
    href: `${BASE}/email-templates`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersEmailTemplates",
  },
  {
    id: "growthPartnersTools",
    href: `${BASE}/tools`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersTools",
  },
  {
    id: "growthPartnersMessages",
    href: `${BASE}/messages`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersMessages",
  },
  {
    id: "growthPartnersProfile",
    href: `${BASE}/profile`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersProfile",
  },
];

export const GROWTH_PARTNERS_SELLER_NAV_IDS = GROWTH_PARTNERS_SELLER_NAV.map((i) => i.id);

/** Paths that stay on legacy /partners (public or non-CSP modules) — no APP soft-redirect. */
export function isPartnersPathExemptFromAppRedirect(pathname: string): boolean {
  if (!pathname.startsWith("/partners")) return true;
  if (
    pathname === "/partners/academy/verify" ||
    pathname.startsWith("/partners/academy/verify/")
  ) {
    return true;
  }
  // Non-CSP partner product modules under /partners — leave alone.
  if (
    pathname.startsWith("/partners/workforce-scheduling") ||
    pathname.startsWith("/partners/team-time") ||
    pathname.startsWith("/partners/business-continuity") ||
    pathname.startsWith("/partners/absence")
  ) {
    return true;
  }
  return false;
}
