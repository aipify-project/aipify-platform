/**
 * Company seller destinations — merchant program only.
 * Aipify CSP hosts stay on GROWTH_PARTNERS_SELLER_NAV.
 */

import { SALES_PARTNER_APP_MODULE_BASE } from "@/lib/sales-partner-app-migration/phase-a-contract";
import type { GrowthPartnersSellerNavItem } from "@/lib/app-portal/growth-partners-seller-nav";

const BASE = SALES_PARTNER_APP_MODULE_BASE;

export const MERCHANT_SELLER_NAV: readonly GrowthPartnersSellerNavItem[] = [
  {
    id: "growthPartnersProducts",
    href: `${BASE}/products`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersProducts",
  },
  {
    id: "growthPartnersLinks",
    href: `${BASE}/links`,
    labelKey: "customerApp.salesPartnerCommercial.approvedSeller.navCampaigns",
  },
  {
    id: "growthPartnersCommissions",
    href: `${BASE}/commissions`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersCommissions",
  },
  {
    id: "growthPartnersMaterials",
    href: `${BASE}/materials`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersMaterials",
  },
  {
    id: "growthPartnersAcademy",
    href: "/app/academy",
    labelKey: "customerApp.portalStructure.nav.growthPartnersAcademy",
  },
  {
    id: "growthPartnersMessages",
    href: `${BASE}/messages`,
    labelKey: "customerApp.portalStructure.nav.growthPartnersMessages",
  },
];

export const MERCHANT_SELLER_NAV_IDS = MERCHANT_SELLER_NAV.map((item) => item.id);
