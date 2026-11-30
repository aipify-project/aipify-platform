/**
 * Entitled module entry cards for APP Home / Dashboard.
 * Only modules with verified ownership appear — Product store remains discovery.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { GROWTH_PARTNERS_MODULE_HREF } from "@/lib/app-portal/program-context";
import {
  buildWorkspaceProductCards,
  type ProductCardStatus,
} from "@/lib/commercial-packages/product-hero";
import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";

export type AppModuleEntryId =
  | "kompis_web"
  | "kompis_bedrift"
  | "sales_partner"
  | "growth_partners";

export type AppModuleEntryCard = {
  id: AppModuleEntryId;
  status: ProductCardStatus | "active";
  openHref: string;
  /** True when the card belongs on Home/Dashboard (entitled). */
  entitled: boolean;
};

export type AppModuleEntryLabels = {
  kompisWeb: string;
  kompisBedrift: string;
  salesPartner: string;
  growthPartners: string;
};

export type AppModuleEntryCardView = AppModuleEntryCard & {
  title: string;
};

/**
 * Build entitled module cards from the shared entitlement snapshot.
 * Growth Partners is independent of paid Sales Partner commercial ownership.
 */
export function buildEntitledModuleEntryCards(input: {
  access: KompisProductAccessRead;
  growthPartnersAuthorized?: boolean;
}): AppModuleEntryCard[] {
  const cards = buildWorkspaceProductCards(input.access)
    .filter((card) => card.inMyProducts)
    .map((card) => ({
      id: card.id as AppModuleEntryId,
      status: card.status,
      openHref: card.openHref ?? FOUNDATION_NAV_BINDINGS.appHome,
      entitled: true,
    }));

  if (input.growthPartnersAuthorized === true) {
    cards.push({
      id: "growth_partners",
      status: "active",
      openHref: GROWTH_PARTNERS_MODULE_HREF,
      entitled: true,
    });
  }

  return cards;
}

export function presentModuleEntryCards(
  cards: AppModuleEntryCard[],
  labels: AppModuleEntryLabels,
): AppModuleEntryCardView[] {
  const titleById: Record<AppModuleEntryId, string> = {
    kompis_web: labels.kompisWeb,
    kompis_bedrift: labels.kompisBedrift,
    sales_partner: labels.salesPartner,
    growth_partners: labels.growthPartners,
  };
  return cards.map((card) => ({
    ...card,
    title: titleById[card.id] ?? card.id,
  }));
}
