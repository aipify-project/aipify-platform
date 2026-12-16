/**
 * APP Kompis — commercial discovery from Agent 1 Product Store catalog + entitlements.
 * Same registry as /app/explore, Platform, and seller surfaces — no parallel catalog.
 * Never invents owned=0 on failed reads. Never recommends owned products.
 * Never offers checkout for families that are not purchase-open.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Translator } from "@/lib/i18n/translate";
import {
  loadAppCatalogForKompisAsk,
  type KompisCatalogProductCard,
} from "./load-app-catalog-for-ask";

export {
  isAppCommercialDiscoveryQuery,
  isAppSellerEligibilityQuery,
} from "./app-commercial-detectors";

export type AppCommercialAnswer = {
  ok: true;
  answer: string;
  actionKeys: string[];
  confidence: "high" | "medium";
  productCards: KompisCatalogProductCard[];
};

function stateLabel(card: KompisCatalogProductCard, t: Translator): string {
  if (card.lifetime && card.state === "active") {
    return t("customerApp.customerCatalog.stateLifetime");
  }
  if (card.state === "active") return t("customerApp.customerCatalog.stateActive");
  if (card.state === "coming_later") return t("customerApp.customerCatalog.stateComingLater");
  if (card.state === "not_licensed") return t("customerApp.customerCatalog.stateNotLicensed");
  return t("customerApp.customerCatalog.stateUnknown");
}

function isOwned(card: KompisCatalogProductCard): boolean {
  return card.state === "active";
}

/**
 * Build APP commercial discovery from the shared Product Store catalog.
 */
export async function buildAppCommercialDiscoveryAnswer(input: {
  t: Translator;
  locale: string;
  supabase: SupabaseClient;
}): Promise<AppCommercialAnswer> {
  const { t, locale, supabase } = input;
  const read = await loadAppCatalogForKompisAsk({ supabase, t, locale });

  const lines: string[] = [];
  if (read.planName) {
    lines.push(
      t("platform.platformKompis.assistant.appProductsPlanLine").replaceAll("{plan}", read.planName),
    );
  } else if (read.accessUnavailable || read.billingUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appProductsPlanUnverified"));
  }

  const owned = read.cards.filter(isOwned);
  const available = read.cards.filter(
    (c) => !isOwned(c) && c.state !== "coming_later" && c.state !== "unknown",
  );
  const comingSoon = read.cards.filter((c) => c.state === "coming_later");
  const unknown = read.cards.filter((c) => c.state === "unknown");

  if (read.accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedUnverified"));
  } else if (owned.length > 0) {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedIntro"));
    for (const card of owned.slice(0, 12)) {
      lines.push(`• ${card.title} — ${stateLabel(card, t)}`);
    }
  } else {
    lines.push(t("platform.platformKompis.assistant.appProductsOwnedEmpty"));
  }

  lines.push("");
  if (read.accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appCommercialCatalogUnverifiedIntro"));
    for (const card of read.cards.slice(0, 10)) {
      const price = card.priceLabel ? ` — ${card.priceLabel}` : "";
      lines.push(`• ${card.title}${price}`);
    }
  } else {
    lines.push(t("platform.platformKompis.assistant.appCommercialAvailableIntro"));
    if (available.length === 0 && comingSoon.length === 0) {
      lines.push(t("platform.platformKompis.assistant.appCommercialAvailableEmpty"));
    }
    for (const card of available.slice(0, 10)) {
      const price = card.priceLabel ? ` — ${card.priceLabel}` : "";
      const purchase = card.checkoutEnabled
        ? t("platform.platformKompis.assistant.appCommercialPurchaseOpen")
        : t("platform.platformKompis.assistant.appCommercialPurchaseClosed");
      lines.push(`• ${card.title}${price}. ${purchase}`);
    }
    if (comingSoon.length > 0) {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appCommercialComingSoonIntro"));
      for (const card of comingSoon.slice(0, 8)) {
        lines.push(`• ${card.title}`);
      }
    }
    if (unknown.length > 0 && owned.length === 0 && available.length === 0) {
      lines.push("");
      lines.push(t("platform.platformKompis.assistant.appProductsAvailableUnverified"));
    }
  }

  lines.push("");
  lines.push(t("platform.platformKompis.assistant.appCommercialNextStep"));

  const actionKeys = ["subscription", "appExplore"];
  const salesCard = read.cards.find(
    (c) => c.id === "sales_partner" || c.id.includes("sales_partner"),
  );
  if (salesCard && !isOwned(salesCard) && !read.accessUnavailable) {
    actionKeys.push("salesPartnerProduct");
  }

  // Cards for UI: owned first for use-questions handled elsewhere; here prefer available + owned.
  const productCards = [
    ...owned,
    ...available.filter((c) => c.checkoutEnabled || Boolean(c.href)),
    ...comingSoon,
  ].slice(0, 6);

  return {
    ok: true,
    answer: lines.filter(Boolean).join("\n").trim(),
    actionKeys,
    confidence: read.accessUnavailable || read.billingUnavailable ? "medium" : "high",
    productCards,
  };
}

/**
 * Explain Aipify Seller (sell Aipify products) vs Sales Partner (customer's own seller program).
 */
export async function buildAppSellerVsSalesPartnerAnswer(input: {
  t: Translator;
  locale: string;
  supabase: SupabaseClient;
}): Promise<AppCommercialAnswer> {
  const { t, locale, supabase } = input;
  const read = await loadAppCatalogForKompisAsk({ supabase, t, locale });
  const salesCard = read.cards.find(
    (c) => c.id === "sales_partner" || c.id.includes("sales_partner"),
  );
  const salesOwned = salesCard ? isOwned(salesCard) : false;

  const lines = [
    t("platform.platformKompis.assistant.appSellerVsSalesPartnerIntro"),
    "",
    t("platform.platformKompis.assistant.appSellerProgramBullet"),
    t("platform.platformKompis.assistant.appSalesPartnerProductBullet"),
    "",
  ];

  if (read.accessUnavailable) {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerOwnershipUnverified"));
  } else if (salesOwned) {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerAlreadyOwned"));
  } else if (salesCard) {
    lines.push(t("platform.platformKompis.assistant.appSalesPartnerAvailable"));
    if (salesCard.priceLabel) {
      lines.push(`• ${salesCard.title} — ${salesCard.priceLabel}`);
    }
    if (!salesCard.checkoutEnabled) {
      lines.push(t("platform.platformKompis.assistant.appCommercialPurchaseClosed"));
    }
  } else {
    // Catalog missing Sales Partner row — do not invent; point to Product Store.
    lines.push(t("platform.platformKompis.assistant.appCommercialAvailableEmpty"));
  }

  lines.push("");
  lines.push(t("platform.platformKompis.assistant.appSellerVsSalesPartnerNextStep"));

  const actionKeys = ["aipifySellerApply"];
  if (!salesOwned && !read.accessUnavailable) {
    actionKeys.push("salesPartnerProduct");
  }
  actionKeys.push("subscription");

  return {
    ok: true,
    answer: lines.filter(Boolean).join("\n").trim(),
    actionKeys,
    confidence: "high",
    productCards: salesCard && !salesOwned ? [salesCard] : salesCard && salesOwned ? [salesCard] : [],
  };
}

/** Enrich entitlement answers with catalog recommendations (exclude owned). */
export async function buildAppEntitlementCommercialAppendix(input: {
  t: Translator;
  locale: string;
  supabase: SupabaseClient;
}): Promise<{
  appendix: string;
  actionKeys: string[];
  productCards: KompisCatalogProductCard[];
  planName: string | null;
}> {
  const discovery = await buildAppCommercialDiscoveryAnswer(input);
  const marker = input.t("platform.platformKompis.assistant.appCommercialAvailableIntro");
  const unverified = input.t("platform.platformKompis.assistant.appCommercialCatalogUnverifiedIntro");
  const parts = discovery.answer.split("\n");
  const startIdx = parts.findIndex(
    (line) =>
      line.trim() === marker.trim() ||
      line.trim() === unverified.trim() ||
      line.includes(marker.slice(0, 28)) ||
      line.includes(unverified.slice(0, 28)),
  );
  const appendix = (startIdx >= 0 ? parts.slice(startIdx) : parts.slice(-8)).join("\n").trim();

  return {
    appendix,
    actionKeys: discovery.actionKeys,
    productCards: discovery.productCards.filter((c) => !isOwned(c)).slice(0, 4),
    planName: null,
  };
}
