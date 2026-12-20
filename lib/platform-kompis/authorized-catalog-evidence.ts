/**
 * Authorized Core catalog evidence for APP Kompis asks.
 * Retrieval aid only — never a final programmed answer.
 * Facts are machine-readable lines for model synthesis; UI cards stay structured.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Translator } from "@/lib/i18n/translate";
import {
  loadAppCatalogForKompisAsk,
  type KompisCatalogProductCard,
} from "./load-app-catalog-for-ask";

export type AuthorizedCatalogEvidence = {
  facts: string[];
  sourceId: string;
  sourceLabel: string;
  productCards: KompisCatalogProductCard[];
  actionKeys: string[];
  accessUnavailable: boolean;
  billingUnavailable: boolean;
};

function isOwned(card: KompisCatalogProductCard): boolean {
  return card.state === "active";
}

/**
 * Load Product Store / entitlement facts from the same Core path as /app/explore.
 * Callers inject these into model orchestration — they must not return this block as the chat reply.
 */
export async function loadAuthorizedCatalogEvidence(input: {
  supabase: SupabaseClient;
  t: Translator;
  locale: string;
}): Promise<AuthorizedCatalogEvidence> {
  const read = await loadAppCatalogForKompisAsk(input);
  const owned = read.cards.filter(isOwned);
  const available = read.cards.filter(
    (c) => !isOwned(c) && c.state !== "coming_later" && c.state !== "unknown",
  );
  const comingSoon = read.cards.filter((c) => c.state === "coming_later");

  const facts: string[] = [];
  if (read.planName) {
    facts.push(`agreement_plan: ${read.planName}`);
  } else if (read.accessUnavailable || read.billingUnavailable) {
    facts.push("agreement_plan: unverified");
  }

  if (read.accessUnavailable) {
    facts.push("owned_products: unverified");
  } else if (owned.length === 0) {
    facts.push("owned_products: none_listed");
  } else {
    for (const card of owned.slice(0, 16)) {
      const life = card.lifetime ? "; lifetime=true" : "";
      facts.push(`owned_product: ${card.title} (state=${card.state}${life})`);
    }
  }

  if (read.accessUnavailable || read.billingUnavailable) {
    facts.push("catalog_listing: unverified");
    for (const card of read.cards.slice(0, 12)) {
      const price = card.priceLabel ? `; price=${card.priceLabel}` : "";
      facts.push(`catalog_product: ${card.title}${price}`);
    }
  } else {
    for (const card of available.slice(0, 12)) {
      const price = card.priceLabel ? `; price=${card.priceLabel}` : "";
      const checkout = card.checkoutEnabled ? "; checkout=open" : "; checkout=closed";
      facts.push(`available_product: ${card.title}${price}${checkout}`);
    }
    for (const card of comingSoon.slice(0, 8)) {
      facts.push(`coming_soon_product: ${card.title}`);
    }
    if (available.length === 0 && comingSoon.length === 0 && owned.length === 0) {
      facts.push("catalog_listing: empty");
    }
  }

  const salesCard = read.cards.find(
    (c) => c.id === "sales_partner" || c.id.includes("sales_partner"),
  );
  if (salesCard) {
    facts.push(
      `sales_partner_product: ${salesCard.title}; owned=${isOwned(salesCard)}; checkout=${salesCard.checkoutEnabled}`,
    );
  }

  const designCard = read.cards.find(
    (c) => c.id === "design_pack" || c.id.includes("design_pack"),
  );
  if (designCard) {
    facts.push(
      `design_pack: ${designCard.title}; owned=${isOwned(designCard)}; note=site_scoped_activation`,
    );
  }

  const actionKeys = ["subscription", "appExplore"];
  if (salesCard && !isOwned(salesCard) && !read.accessUnavailable) {
    actionKeys.push("salesPartnerProduct");
  }
  actionKeys.push("aipifySellerApply");

  const productCards = [
    ...owned,
    ...available.filter((c) => c.checkoutEnabled || Boolean(c.href)),
    ...comingSoon,
  ].slice(0, 8);

  return {
    facts,
    sourceId: "app-product-store-catalog",
    sourceLabel: input.t("platform.platformKompis.assistant.appCommercialSourceLabel"),
    productCards,
    actionKeys,
    accessUnavailable: read.accessUnavailable,
    billingUnavailable: read.billingUnavailable,
  };
}

/** Whether catalog retrieval is a useful optimization for this message (not an answer router). */
export function shouldRetrieveCatalogEvidence(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  return (
    /\b(produkt\w*|products?|modul\w*|modules?|pakke\w*|packages?|lisens\w*|licenses?|abonnement|subscription|pris\w*|prices?|pricing|bestill|order|buy|kjøp|köp|køb|selge|sell|sälja|sælge|sales\s*partner|design\s*pack|designpakke|oppgrader|upgrade|entitlement|tilgjengelig|available|eier|own|har jeg|do i have|kan jeg|can i)\b/.test(
      q,
    ) ||
    (/\b(commission|provision)\b/.test(q) || /provisjon\w*/.test(q))
  );
}
